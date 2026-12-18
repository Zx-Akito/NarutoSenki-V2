#pragma once
#include "Defines.h"
#include "Utils/ModCustomXml.hpp"

// Kept for backward compatibility. Character mappings now come from
// lua/class/ModCustomXml.lua instead of the old Characters.lua file.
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

	void reload()
	{
		ModCustomXml::get().reload();
	}
};
