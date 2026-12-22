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

import java.io.FileInputStream;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.MediaPlayer.OnCompletionListener;
import android.media.MediaPlayer.OnErrorListener;
import android.media.MediaPlayer.OnPreparedListener;
import android.util.Log;

public class Cocos2dxMusic {
	// ===========================================================
	// Constants
	// ===========================================================

	private static final String TAG = Cocos2dxMusic.class.getSimpleName();

	// ===========================================================
	// Fields
	// ===========================================================

	private final Context mContext;
	private MediaPlayer mBackgroundMediaPlayer;
	private float mLeftVolume;
	private float mRightVolume;
	private boolean mPaused;
    private boolean mIsLoop = false;
	private boolean mPrepared;
	private boolean mPlayWhenPrepared;
	private String mCurrentPath;

	// ===========================================================
	// Constructors
	// ===========================================================

	public Cocos2dxMusic(final Context pContext) {
		this.mContext = pContext;

		this.initData();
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

	public synchronized void preloadBackgroundMusic(final String pPath) {
		if ((this.mCurrentPath == null) || (!this.mCurrentPath.equals(pPath))) {
			this.createMediaplayer(pPath);
		}
	}

	public synchronized void playBackgroundMusic(final String path, final boolean isLoop) {
		if (mCurrentPath == null) {
			this.createMediaplayer(path);
		} else if (!mCurrentPath.equals(path)) {
			this.createMediaplayer(path);
		}

		if (mBackgroundMediaPlayer == null) {
			Log.e(Cocos2dxMusic.TAG, "playBackgroundMusic: background media player is null");
		} else {
			try {
				mIsLoop = isLoop;
				mPlayWhenPrepared = true;
				mPaused = false;
				if (mPrepared) {
					mBackgroundMediaPlayer.setLooping(isLoop);
					mBackgroundMediaPlayer.seekTo(0);
					if (!mBackgroundMediaPlayer.isPlaying()) {
						mBackgroundMediaPlayer.start();
					}
				}
			} catch (final Exception e) {
				mPlayWhenPrepared = false;
				Log.e(Cocos2dxMusic.TAG, "playBackgroundMusic: error state", e);
			}
		}
	}

	public synchronized void stopBackgroundMusic() {
		if (this.mBackgroundMediaPlayer != null) {
			mPlayWhenPrepared = false;
			this.mPaused = false;
			if (mPrepared) {
				try {
					if (mBackgroundMediaPlayer.isPlaying()) {
						mBackgroundMediaPlayer.pause();
					}
					mBackgroundMediaPlayer.seekTo(0);
				} catch (final IllegalStateException e) {
					Log.e(Cocos2dxMusic.TAG, "stopBackgroundMusic: error state", e);
				}
			}
		}
	}

	public synchronized void pauseBackgroundMusic() {
		if (this.mBackgroundMediaPlayer != null && this.mPlayWhenPrepared) {
			this.mPlayWhenPrepared = false;
			this.mPaused = true;
			if (mPrepared) {
				try {
					if (this.mBackgroundMediaPlayer.isPlaying()) {
						this.mBackgroundMediaPlayer.pause();
					}
				} catch (final IllegalStateException e) {
					Log.e(Cocos2dxMusic.TAG, "pauseBackgroundMusic: error state", e);
				}
			}
		}
	}

	public synchronized void resumeBackgroundMusic() {
		if (this.mBackgroundMediaPlayer != null && this.mPaused) {
			if (mPrepared) {
				try {
					this.mBackgroundMediaPlayer.start();
				} catch (final IllegalStateException e) {
					Log.e(Cocos2dxMusic.TAG, "resumeBackgroundMusic: error state", e);
					return;
				}
			} else {
				this.mPlayWhenPrepared = true;
			}
			this.mPaused = false;
		}
	}

	public synchronized void rewindBackgroundMusic() {
		if (this.mBackgroundMediaPlayer != null) {
			playBackgroundMusic(mCurrentPath, mIsLoop);
		}
	}

	public synchronized boolean isBackgroundMusicPlaying() {
		if (this.mBackgroundMediaPlayer == null) {
			return false;
		}
		if (!mPrepared) {
			// Avoid restarting or replacing a track while asynchronous preparation is pending.
			return mPlayWhenPrepared;
		}
		try {
			return this.mBackgroundMediaPlayer.isPlaying();
		} catch (final IllegalStateException e) {
			Log.e(Cocos2dxMusic.TAG, "isBackgroundMusicPlaying: error state", e);
			return false;
		}
	}

	public synchronized void end() {
		if (this.mBackgroundMediaPlayer != null) {
			this.mBackgroundMediaPlayer.release();
		}

		this.initData();
	}

	public synchronized float getBackgroundVolume() {
		if (this.mBackgroundMediaPlayer != null) {
			return (this.mLeftVolume + this.mRightVolume) / 2;
		} else {
			return 0.0f;
		}
	}

	public synchronized void setBackgroundVolume(float pVolume) {
		if (pVolume < 0.0f) {
			pVolume = 0.0f;
		}

		if (pVolume > 1.0f) {
			pVolume = 1.0f;
		}

		this.mLeftVolume = this.mRightVolume = pVolume;
		if (this.mBackgroundMediaPlayer != null && mPrepared) {
			this.mBackgroundMediaPlayer.setVolume(this.mLeftVolume, this.mRightVolume);
		}
	}

	private void initData() {
		this.mLeftVolume = 0.5f;
		this.mRightVolume = 0.5f;
		this.mBackgroundMediaPlayer = null;
		this.mPaused = false;
		this.mPrepared = false;
		this.mPlayWhenPrepared = false;
		this.mIsLoop = false;
		this.mCurrentPath = null;
	}

	/**
	 * Create a player and prepare it without blocking the game thread.
	 */
	private void createMediaplayer(final String pPath) {
		if (this.mBackgroundMediaPlayer != null) {
			this.mBackgroundMediaPlayer.release();
		}

		MediaPlayer mediaPlayer = new MediaPlayer();
		this.mBackgroundMediaPlayer = mediaPlayer;
		this.mCurrentPath = pPath;
		this.mPrepared = false;
		this.mPlayWhenPrepared = false;
		this.mPaused = false;

		try {
			mediaPlayer.setAudioAttributes(new AudioAttributes.Builder()
					.setUsage(AudioAttributes.USAGE_GAME)
					.setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
					.build());

			if (pPath.startsWith("/")) {
				try (FileInputStream fis = new FileInputStream(pPath)) {
					mediaPlayer.setDataSource(fis.getFD());
				}
			} else {
				try (AssetFileDescriptor assetFileDescriptor = this.mContext.getAssets().openFd(pPath)) {
					mediaPlayer.setDataSource(assetFileDescriptor.getFileDescriptor(), assetFileDescriptor.getStartOffset(), assetFileDescriptor.getLength());
				}
			}

			mediaPlayer.setOnPreparedListener(new OnPreparedListener() {
				@Override
				public void onPrepared(MediaPlayer player) {
					synchronized (Cocos2dxMusic.this) {
						if (player != mBackgroundMediaPlayer) {
							return;
						}
						mPrepared = true;
						try {
							player.setVolume(mLeftVolume, mRightVolume);
							player.setLooping(mIsLoop);
							if (mPlayWhenPrepared) {
								player.start();
							}
						} catch (final IllegalStateException e) {
							mPlayWhenPrepared = false;
							Log.e(Cocos2dxMusic.TAG, "onPrepared: error state", e);
						}
					}
				}
			});
			mediaPlayer.setOnCompletionListener(new OnCompletionListener() {
				@Override
				public void onCompletion(MediaPlayer player) {
					synchronized (Cocos2dxMusic.this) {
						if (player == mBackgroundMediaPlayer) {
							mPlayWhenPrepared = false;
							mPaused = false;
						}
					}
				}
			});
			mediaPlayer.setOnErrorListener(new OnErrorListener() {
				@Override
				public boolean onError(MediaPlayer player, int what, int extra) {
					synchronized (Cocos2dxMusic.this) {
						if (player == mBackgroundMediaPlayer) {
							player.release();
							mBackgroundMediaPlayer = null;
							mCurrentPath = null;
							mPrepared = false;
							mPlayWhenPrepared = false;
							mPaused = false;
						}
					}
					Log.e(Cocos2dxMusic.TAG, "MediaPlayer error: what=" + what + ", extra=" + extra);
					return true;
				}
			});
			mediaPlayer.prepareAsync();
		} catch (final Exception e) {
			mediaPlayer.release();
			this.mBackgroundMediaPlayer = null;
			this.mCurrentPath = null;
			Log.e(Cocos2dxMusic.TAG, "error: " + e.getMessage(), e);
		}
	}

	// ===========================================================
	// Inner and Anonymous Classes
	// ===========================================================
}
