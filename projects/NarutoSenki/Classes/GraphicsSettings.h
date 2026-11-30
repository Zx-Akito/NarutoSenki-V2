#pragma once
#include "cocos2d.h"

namespace GraphicsSettings
{
    enum Quality { LOW = 0, MEDIUM = 1, HIGH = 2 };

    inline cocos2d::CCUserDefault *defaults()
    {
        return cocos2d::CCUserDefault::sharedUserDefault();
    }

    inline int quality()
    {
        int q = defaults()->getIntegerForKey("graphicsQuality", MEDIUM);
        return q < LOW ? LOW : (q > HIGH ? HIGH : q);
    }

    inline bool shadowsEnabled()
    {
        return defaults()->getBoolForKey("graphicsShadows", true);
    }

    inline unsigned char groundShadowOpacity()
    {
        switch (quality())
        {
        case LOW: return 65;
        case HIGH: return 155;
        default: return 105;
        }
    }

    inline unsigned char afterimageOpacity()
    {
        switch (quality())
        {
        case LOW: return 100;
        case HIGH: return 200;
        default: return 150;
        }
    }

    inline bool highQuality() { return quality() == HIGH; }
    inline bool lowQuality() { return quality() == LOW; }

    // Apply texture filtering to the currently running scene. This is a live
    // render-state change; it does not recreate the scene or restart the app.
    inline void applyTextureFiltering(cocos2d::CCNode *node)
    {
        if (!node)
            return;

        cocos2d::CCSprite *sprite = dynamic_cast<cocos2d::CCSprite *>(node);
        if (sprite && sprite->getTexture())
        {
            if (lowQuality())
                sprite->getTexture()->setAliasTexParameters();
            else
                sprite->getTexture()->setAntiAliasTexParameters();
        }

        cocos2d::CCArray *children = node->getChildren();
        if (!children)
            return;

        for (unsigned int i = 0; i < children->count(); ++i)
        {
            cocos2d::CCObject *child = children->objectAtIndex(i);
            applyTextureFiltering(dynamic_cast<cocos2d::CCNode *>(child));
        }
    }

    inline void applyToRunningScene()
    {
        cocos2d::CCScene *scene = cocos2d::CCDirector::sharedDirector()->getRunningScene();
        if (scene)
            applyTextureFiltering(scene);
    }
}
