#pragma once
#include "Defines.h"
#include "Utils/ModCustomXml.hpp"

// Kept for backward compatibility. All mapping data now comes from lua/class/ModCustomXml.lua.
class CharacterAlias
{
public:
	static string resolve(const string &name)
	{
		return ModCustomXml::resolveUnit(name);
	}

	static bool isAlias(const string &name)
	{
		return ModCustomXml::resolveUnit(name) != name;
	}

	static string skillSource(const string &name, int n)
	{
		return ModCustomXml::skillSource(name, n);
	}

	static void reload()
	{
		ModCustomXml::get().reload();
	}
};
