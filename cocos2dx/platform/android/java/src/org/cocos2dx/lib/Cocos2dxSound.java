/****************************************************************************
Copyright (c) 2010-2011 cocos2d-x.org

http://www.cocos2d-x.org

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
 ****************************************************************************/
package org.cocos2dx.lib;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.SoundPool;
import android.os.Build;
import android.util.Log;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Map.Entry;
import java.util.Set;

public class Cocos2dxSound {
	// ===========================================================
	// Constants
	// ===========================================================
	public static final int MAX_SIMULTANEOUS_STREAMS_DEFAULT = 32;
	public static final int MAX_SIMULTANEOUS_STREAMS_I9100 = 20;

	private static final String TAG = "Cocos2dxSound";

	// ===========================================================
	// Fields
	// ===========================================================

	private final Context mContext;
	private SoundPool mSoundPool;
	private float mLeftVolume;
	private float mRightVolume;

	// sound path and stream ids map
	// a file may be played many times at the same time
	// so there is an array map to a file path
	private final HashMap<String, ArrayList<Integer>> mPathStreamIDsMap = new HashMap<String, ArrayList<Integer>>();

	private final HashMap<String, Integer> mPathSoundIDMap = new HashMap<String, Integer>();
	private final Set<Integer> mLoadedSoundIDs = new HashSet<Integer>();
	
	private final ArrayList<SoundInfoForLoadedCompleted> mEffecToPlayWhenLoadedArray = new ArrayList<SoundInfoForLoadedCompleted>();
	
	private int simultaneousStreams;

	private static final float SOUND_RATE = 1.0f;
	private static final int SOUND_PRIORITY = 1;
	private static final int SOUND_QUALITY = 0;

	private final static int INVALID_SOUND_ID = -1;
	private final static int INVALID_STREAM_ID = -1;

	// ===========================================================
	// Constructors
	// ===========================================================

	public Cocos2dxSound(final Context pContext, final int simultaneousStreams) {
		this.mContext = pContext;
		this.initData(simultaneousStreams);
	}

	private void initData(final int simultaneousStreams) {
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
			final AudioAttributes audioAttributes = new AudioAttributes.Builder()
					.setUsage(AudioAttributes.USAGE_GAME)
					.setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
					.build();
			this.mSoundPool = new SoundPool.Builder()
					.setAudioAttributes(audioAttributes)
					.setMaxStreams(simultaneousStreams)
					.build();
		} else {
			this.mSoundPool = new SoundPool(simultaneousStreams, AudioManager.STREAM_MUSIC, Cocos2dxSound.SOUND_QUALITY);
		}
        this.mSoundPool.setOnLoadCompleteListener(new OnLoadCompletedListener());
		
		this.mLeftVolume = 0.5f;
		this.simultaneousStreams = simultaneousStreams;
		this.mRightVolume = 0.5f;
		
	}

	// ===========================================================
	// Getter & Setter
	// ===========================================================

	// ===========================================================
	// Methods for/from SuperClass/Interfaces
	// ===========================================================

	// ===========================================================
	// Methods
	// ===========================================================

	public int preloadEffect(final String pPath) {
		synchronized (this) {
			Integer soundID = this.mPathSoundIDMap.get(pPath);

			if (soundID == null) {
				soundID = this.createSoundIDFromAsset(pPath);
				// save value just in case if file is really loaded
				if (soundID != Cocos2dxSound.INVALID_SOUND_ID) {
					this.mPathSoundIDMap.put(pPath, soundID);
				}
			}

			return soundID;
		}
	}

	public void unloadEffect(final String pPath) {
		synchronized (this) {
			// stop effects
			final ArrayList<Integer> streamIDs = this.mPathStreamIDsMap.get(pPath);
			if (streamIDs != null) {
				for (final Integer pStreamID : streamIDs) {
					this.mSoundPool.stop(pStreamID);
				}
			}
			this.mPathStreamIDsMap.remove(pPath);

			// unload effect
			final Integer soundID = this.mPathSoundIDMap.remove(pPath);
			if (soundID != null) {
				this.mLoadedSoundIDs.remove(soundID);
				this.mSoundPool.unload(soundID);
				for (Iterator<SoundInfoForLoadedCompleted> iter = mEffecToPlayWhenLoadedArray.iterator(); iter.hasNext();) {
					SoundInfoForLoadedCompleted info = iter.next();
					if (info.soundID == soundID) {
						iter.remove();
					}
				}
			}
		}
	}

	public int playEffect(final String pPath, final boolean pLoop) {
		synchronized (this) {
			Integer soundID = this.mPathSoundIDMap.get(pPath);
			if (soundID == null) {
				soundID = this.preloadEffect(pPath);
			}
			if (soundID == Cocos2dxSound.INVALID_SOUND_ID) {
				return Cocos2dxSound.INVALID_SOUND_ID;
			}

			if (this.mLoadedSoundIDs.contains(soundID)) {
				return this.doPlayEffect(pPath, soundID.intValue(), pLoop);
			}

			mEffecToPlayWhenLoadedArray.add(new SoundInfoForLoadedCompleted(pPath, soundID.intValue(), pLoop));
			return Cocos2dxSound.INVALID_STREAM_ID;
		}
	}

	public void stopEffect(final int pStreamID) {
		if (pStreamID == Cocos2dxSound.INVALID_STREAM_ID) {
			return;
		}

		synchronized (this) {
			this.mSoundPool.stop(pStreamID);

			// remove record
			for (final String pPath : this.mPathStreamIDsMap.keySet()) {
				if (this.mPathStreamIDsMap.get(pPath).contains(pStreamID)) {
					this.mPathStreamIDsMap.get(pPath).remove((Integer) pStreamID);
					break;
				}
			}
		}
	}

	public void pauseEffect(final int pStreamID) {
		if (pStreamID != Cocos2dxSound.INVALID_STREAM_ID) {
			synchronized (this) {
				this.mSoundPool.pause(pStreamID);
			}
		}
	}

	public void resumeEffect(final int pStreamID) {
		if (pStreamID != Cocos2dxSound.INVALID_STREAM_ID) {
			synchronized (this) {
				this.mSoundPool.resume(pStreamID);
			}
		}
	}

	public void pauseAllEffects() {
		synchronized (this) {
			this.mSoundPool.autoPause();
		}
	}

	public void resumeAllEffects() {
		// can not only invoke SoundPool.autoResume() here, because
		// it only resumes all effects paused by pauseAllEffects()
		synchronized (this) {
			if (!this.mPathStreamIDsMap.isEmpty()) {
				final Iterator<Entry<String, ArrayList<Integer>>> iter = this.mPathStreamIDsMap.entrySet().iterator();
				while (iter.hasNext()) {
					final Entry<String, ArrayList<Integer>> entry = iter.next();
					for (final int pStreamID : entry.getValue()) {
						this.mSoundPool.resume(pStreamID);
					}
				}
			}
		}
	}

	@SuppressWarnings("unchecked")
	public void stopAllEffects() {
		synchronized (this) {
			// stop effects
			if (!this.mPathStreamIDsMap.isEmpty()) {
				final Iterator<?> iter = this.mPathStreamIDsMap.entrySet().iterator();
				while (iter.hasNext()) {
					final Map.Entry<String, ArrayList<Integer>> entry = (Map.Entry<String, ArrayList<Integer>>) iter.next();
					for (final int pStreamID : entry.getValue()) {
						this.mSoundPool.stop(pStreamID);
					}
				}
			}

			// remove records and discard sounds that have not loaded yet
			this.mPathStreamIDsMap.clear();
			this.mEffecToPlayWhenLoadedArray.clear();
		}
	}

	public synchronized float getEffectsVolume() {
		return (this.mLeftVolume + this.mRightVolume) / 2;
	}

	public void setEffectsVolume(float pVolume) {
		// pVolume should be in [0, 1.0]
		if (pVolume < 0) {
			pVolume = 0;
		}
		if (pVolume > 1) {
			pVolume = 1;
		}

		synchronized (this) {
			this.mLeftVolume = this.mRightVolume = pVolume;

			// change the volume of playing sounds
			if (!this.mPathStreamIDsMap.isEmpty()) {
				final Iterator<Entry<String, ArrayList<Integer>>> iter = this.mPathStreamIDsMap.entrySet().iterator();
				while (iter.hasNext()) {
					final Entry<String, ArrayList<Integer>> entry = iter.next();
					for (final int pStreamID : entry.getValue()) {
						this.mSoundPool.setVolume(pStreamID, this.mLeftVolume, this.mRightVolume);
					}
				}
			}
		}
	}

	public void end() {
		synchronized (this) {
			this.mSoundPool.release();
			this.mPathStreamIDsMap.clear();
			this.mPathSoundIDMap.clear();
			this.mLoadedSoundIDs.clear();
			this.mEffecToPlayWhenLoadedArray.clear();

			this.mLeftVolume = 0.5f;
			this.mRightVolume = 0.5f;
			this.initData(this.simultaneousStreams);
		}
	}

	public synchronized int createSoundIDFromAsset(final String pPath) {
		int soundID = Cocos2dxSound.INVALID_SOUND_ID;

		try {
			if (pPath.startsWith("/")) {
				soundID = this.mSoundPool.load(pPath, 0);
			} else {
				try (AssetFileDescriptor assetFileDescriptor = this.mContext.getAssets().openFd(pPath)) {
					soundID = this.mSoundPool.load(assetFileDescriptor, 0);
				}
			}
		} catch (final Exception e) {
			soundID = Cocos2dxSound.INVALID_SOUND_ID;
			Log.e(Cocos2dxSound.TAG, "error: " + e.getMessage(), e);
		}

		// mSoundPool.load returns 0 if something goes wrong, for example a file does not exist
		if (soundID == 0) {
			soundID = Cocos2dxSound.INVALID_SOUND_ID;
		}

		return soundID;
	}
	
	private int doPlayEffect(final String pPath, final int soundId, final boolean pLoop) {
		// play sound
		int streamID = this.mSoundPool.play(soundId, this.mLeftVolume, this.mRightVolume, Cocos2dxSound.SOUND_PRIORITY, pLoop ? -1 : 0, Cocos2dxSound.SOUND_RATE);
		if (streamID == 0) {
			return Cocos2dxSound.INVALID_STREAM_ID;
		}

		// record stream id
		ArrayList<Integer> streamIDs = this.mPathStreamIDsMap.get(pPath);
		if (streamIDs == null) {
			streamIDs = new ArrayList<Integer>();
			this.mPathStreamIDsMap.put(pPath, streamIDs);
		}
		streamIDs.add(streamID);
		
		return streamID;
	}

	// ===========================================================
	// Inner and Anonymous Classes
	// ===========================================================
	
	public class SoundInfoForLoadedCompleted {
		public int soundID;
	    public boolean isLoop;
	    public String path;
	    
	    public SoundInfoForLoadedCompleted(String path, int soundId, boolean isLoop) {
	    	this.path = path;
	    	this.soundID = soundId;
	    	this.isLoop = isLoop;
	    }
	}
	
	public class OnLoadCompletedListener implements SoundPool.OnLoadCompleteListener {

		@Override
		public void onLoadComplete(SoundPool soundPool, int sampleId, int status) {
			synchronized (Cocos2dxSound.this) {
				if (soundPool != mSoundPool) {
					return;
				}

				if (status == 0) {
					mLoadedSoundIDs.add(sampleId);
				} else {
					for (Iterator<Entry<String, Integer>> iter = mPathSoundIDMap.entrySet().iterator(); iter.hasNext();) {
						if (iter.next().getValue() == sampleId) {
							iter.remove();
						}
					}
				}

				for (Iterator<SoundInfoForLoadedCompleted> iter = mEffecToPlayWhenLoadedArray.iterator(); iter.hasNext();) {
					SoundInfoForLoadedCompleted info = iter.next();
					if (sampleId == info.soundID) {
						if (status == 0) {
							doPlayEffect(info.path, info.soundID, info.isLoop);
						}
						iter.remove();
					}
				}
			}
		}
	}
}
