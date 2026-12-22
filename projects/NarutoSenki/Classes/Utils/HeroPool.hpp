#pragma once
#include "Defines.h"
#include "Utils/ModCustomXml.hpp"

// Pool of heroes used for random companions / enemies / random deathmatch.
// Includes built-in heroes and custom characters declared in
// lua/class/ModCustomXml.lua (#Characters).
class HeroPool
{
public:
	static const vector<string> &list()
	{
		static const vector<string> pool = build();
		return pool;
	}

	static size_t size()
	{
		return list().size();
	}

	static const char *at(size_t i)
	{
		return list()[i].c_str();
	}

private:
	static vector<string> build()
	{
		vector<string> out;
		for (size_t i = 0; i < kHeroNum; i++)
			out.push_back(kHeroList[i]);
		for (const auto &name : ModCustomXml::customHeroNames())
			out.push_back(name);
		return out;
	}
};
