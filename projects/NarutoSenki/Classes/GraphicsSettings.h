#pragma once
#include "cocos2d.h"
namespace GraphicsSettings { enum Quality { LOW=0, MEDIUM=1, HIGH=2 }; inline int quality(){ int q=UserDefault::sharedUserDefault()->getIntegerForKey("graphicsQuality",MEDIUM); return q<LOW?LOW:(q>HIGH?HIGH:q); } inline bool shadowsEnabled(){ return UserDefault::sharedUserDefault()->getBoolForKey("graphicsShadows",true); } inline bool highQuality(){ return quality()==HIGH; } inline bool lowQuality(){ return quality()==LOW; } }
