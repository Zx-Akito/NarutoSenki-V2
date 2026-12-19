#pragma once
#include "Defines.h"
#include <map>
#include <set>
#include <sstream>
#include <vector>
#include <array>

/**
 * ModCustomXml
 *
 * Reads lua/class/ModCustomXml.lua (a plain-text mapping file, it is NOT executed as Lua)
 * and links custom names to names that exist in the source code.
 *
 * Sections:
 *   #Characters   CustomName = SourceName | { SourceName, Skill1 = X, ... }
 *   #Mon          CustomMon = SourceMon[, SpriteAtlasPath...]
 *   #Kugutsu      CustomPuppet = SourcePuppet
 *   #Kuchiyose    CustomSummon = SourceSummon
 *   #Assets       custom_frame.png = source_frame.png
 *   #SkillEffects CustomEffect = SourceEffect
 *   #Gears        CharacterName = Gear08,Gear00,Gear06
 */
class ModCustomXml
{
public:
	struct CharEntry
	{
		string base;
		std::array<string, 5> skill;
	};

	static ModCustomXml &get()
	{
		static ModCustomXml inst;
		return inst;
	}

	// ---- Characters / Kugutsu / Kuchiyose (class selection + xml fallback) ----

	// Resolve a custom unit name to the source name used to pick the C++ class.
	static string resolveUnit(const string &name)
	{
		auto &self = get();
		self.ensureLoaded();
		auto it = self._chars.find(name);
		if (it != self._chars.end())
			return it->second.base;
		auto k = self._kugutsu.find(name);
		if (k != self._kugutsu.end())
			return k->second;
		auto s = self._kuchiyose.find(name);
		if (s != self._kuchiyose.end())
			return s->second;
		return name;
	}

	static bool isCustomCharacter(const string &name)
	{
		auto &self = get();
		self.ensureLoaded();
		return self._chars.find(name) != self._chars.end();
	}

	static string skillSource(const string &name, int n)
	{
		auto &self = get();
		self.ensureLoaded();
		auto it = self._chars.find(name);
		if (it == self._chars.end() || n < 1 || n > 5)
			return "";
		return it->second.skill[n - 1];
	}

	// ---- Mon ----
	static string resolveMon(const string &name)
	{
		auto &self = get();
		self.ensureLoaded();
		auto it = self._mon.find(name);
		return it == self._mon.end() ? name : it->second;
	}

	static const std::set<string> &monSpritePlists()
	{
		auto &self = get();
		self.ensureLoaded();
		return self._monSpritePlists;
	}

	// ---- Skill effects ----
	static string skillEffect(const string &name)
	{
		auto &self = get();
		self.ensureLoaded();
		auto it = self._effects.find(name);
		return it == self._effects.end() ? name : it->second;
	}

	// ---- Gears ----
	// Set while a character is re-created with its gears copied from the old one (random deathmatch).
	static bool &suppressPresetGears()
	{
		static bool flag = false;
		return flag;
	}

	static const vector<GearType> &gears(const string &name)
	{
		static const vector<GearType> kEmpty;
		auto &self = get();
		self.ensureLoaded();
		auto it = self._gears.find(name);
		return it == self._gears.end() ? kEmpty : it->second;
	}

	// ---- Assets (sprite frame names) ----
	// Used as the CCSpriteFrameCache missing-frame resolver.
	static const char *assetResolver(const char *frameName)
	{
		static string result;
		if (!frameName)
			return nullptr;
		string mapped = resolveAsset(frameName);
		if (mapped.empty() || mapped == frameName)
			return nullptr;
		result = mapped;
		return result.c_str();
	}

	static string resolveAsset(const string &frameName)
	{
		auto &self = get();
		self.ensureLoaded();
		if (self._assets.empty() && self._effects.empty() && self._chars.empty() && self._mon.empty())
			return "";

		// 1. Exact frame mapping.
		auto it = self._assets.find(frameName);
		if (it != self._assets.end())
			return it->second;

		// 2. Prefix mapping: "<Custom>_xxx.png" -> "<Source>_xxx.png".
		size_t us = frameName.find('_');
		if (us != string::npos && us > 0)
		{
			string prefix = frameName.substr(0, us);
			string rest = frameName.substr(us);
			const string *src = self.findPrefixSource(prefix);
			if (src)
				return *src + rest;
		}
		return "";
	}

	// ---- Random pool ----
	// Names of custom characters that can safely appear as random heroes/companions/enemies.
	static const vector<string> &customHeroNames()
	{
		auto &self = get();
		self.ensureLoaded();
		return self._customHeroes;
	}

	// True if Unit xml of the given unit exists in any known unit folder.
	static bool unitXmlExists(const string &n)
	{
		auto fileUtils = FileUtils::sharedFileUtils();
		for (const char *dir : {"Ninja", "Kuchiyose", "Kugutsu", "Guardian"})
		{
			string p = fileUtils->fullPathForFilename(AppFormat::format("Unit/{}/{}/{}.xml", dir, n, n).c_str());
			if (fileUtils->isFileExist(p))
				return true;
		}
		return false;
	}

	void reload()
	{
		_loaded = false;
		ensureLoaded();
	}

private:
	std::map<string, CharEntry> _chars;
	std::map<string, string> _mon;
	std::set<string> _monSpritePlists;
	std::map<string, string> _kugutsu;
	std::map<string, string> _kuchiyose;
	std::map<string, string> _assets;
	std::map<string, string> _effects;
	std::map<string, vector<GearType>> _gears;
	vector<string> _customHeroes;
	bool _loaded = false;

	enum class Section
	{
		None,
		Characters,
		Mon,
		Kugutsu,
		Kuchiyose,
		Assets,
		SkillEffects,
		Gears,
		Ignored
	};

	static string trim(const string &s)
	{
		size_t b = s.find_first_not_of(" \t\r\n");
		if (b == string::npos)
			return "";
		size_t e = s.find_last_not_of(" \t\r\n");
		return s.substr(b, e - b + 1);
	}

	static vector<string> split(const string &s, char sep)
	{
		vector<string> out;
		std::stringstream ss(s);
		string item;
		while (std::getline(ss, item, sep))
			out.push_back(trim(item));
		return out;
	}

	const string *findPrefixSource(const string &prefix) const
	{
		auto c = _chars.find(prefix);
		if (c != _chars.end())
			return &c->second.base;
		auto m = _mon.find(prefix);
		if (m != _mon.end())
			return &m->second;
		auto k = _kugutsu.find(prefix);
		if (k != _kugutsu.end())
			return &k->second;
		auto s = _kuchiyose.find(prefix);
		if (s != _kuchiyose.end())
			return &s->second;
		auto e = _effects.find(prefix);
		if (e != _effects.end())
			return &e->second;
		return nullptr;
	}

	static Section sectionOf(const string &name)
	{
		if (name == "Characters")
			return Section::Characters;
		if (name == "Mon")
			return Section::Mon;
		if (name == "Kugutsu")
			return Section::Kugutsu;
		if (name == "Kuchiyose")
			return Section::Kuchiyose;
		if (name == "Assets")
			return Section::Assets;
		if (name == "SkillEffects" || name == "Effects")
			return Section::SkillEffects;
		if (name == "Gears")
			return Section::Gears;
		return Section::Ignored; // #Buff, #Clone, #Transform, ... (not used yet)
	}

	static bool parseGear(const string &token, GearType &out)
	{
		if (token.size() != 6 || token.compare(0, 4, "Gear") != 0)
			return false;
		if (token[4] < '0' || token[4] > '9' || token[5] < '0' || token[5] > '9')
			return false;
		int n = (token[4] - '0') * 10 + (token[5] - '0');
		if (n < 0 || n > 8)
			return false;
		out = static_cast<GearType>(n);
		return true;
	}

	static string readFile()
	{
		auto fileUtils = FileUtils::sharedFileUtils();
		for (const char *file : {"class/ModCustomXml.lua", "ModCustomXml.lua"})
		{
			string path = fileUtils->fullPathForFilename(file);
			if (!fileUtils->isFileExist(path))
				continue;
			unsigned long size = 0;
			unsigned char *data = fileUtils->getFileData(path.c_str(), "r", &size);
			if (!data)
				continue;
			string content((const char *)data, size);
			delete[] data;
			return content;
		}
		return "";
	}

	void ensureLoaded()
	{
		if (_loaded)
			return;
		_loaded = true;
		_chars.clear();
		_mon.clear();
		_monSpritePlists.clear();
		_kugutsu.clear();
		_kuchiyose.clear();
		_assets.clear();
		_effects.clear();
		_gears.clear();
		_customHeroes.clear();

		string content = readFile();
		if (content.empty())
		{
			CCLOG("[ModCustomXml] class/ModCustomXml.lua not found, mod mapping disabled");
			return;
		}

		std::stringstream stream(content);
		string line;
		Section section = Section::None;
		while (std::getline(stream, line))
		{
			line = trim(line);
			if (line.empty() || line.compare(0, 2, "--") == 0)
				continue;
			if (line[0] == '#')
			{
				section = sectionOf(trim(line.substr(1)));
				continue;
			}
			parseLine(section, line);
		}

		// Build the list of custom characters that can appear randomly.
		std::set<string> builtIn;
		for (size_t i = 0; i < kHeroNum; i++)
			builtIn.insert(kHeroList[i]);
		for (const auto &kv : _chars)
		{
			if (builtIn.count(kv.first))
				continue; // overrides a built-in hero, already in the pool
			if (!unitXmlExists(kv.first) && !unitXmlExists(kv.second.base))
			{
				CCLOG("[ModCustomXml] skip %s: no xml for it or for %s", kv.first.c_str(), kv.second.base.c_str());
				continue;
			}
			_customHeroes.push_back(kv.first);
		}
	}

	void parseLine(Section section, const string &line)
	{
		size_t eq = line.find('=');
		if (section == Section::None || section == Section::Ignored)
			return;
		if (eq == string::npos)
			return;
		string lhs = trim(line.substr(0, eq));
		string rhs = trim(line.substr(eq + 1));
		if (lhs.empty() || rhs.empty())
			return;

		switch (section)
		{
		case Section::Characters:
			parseCharacter(lhs, rhs);
			break;
		case Section::Mon:
		{
			const auto fields = split(rhs, ',');
			if (fields.empty() || fields[0].empty())
				break;
			if (lhs != fields[0])
				_mon[lhs] = fields[0];
			for (size_t i = 1; i < fields.size(); i++)
			{
				if (!fields[i].empty())
					_monSpritePlists.insert(fields[i]);
			}
			break;
		}
		case Section::Kugutsu:
			if (lhs != rhs)
				_kugutsu[lhs] = rhs;
			break;
		case Section::Kuchiyose:
			if (lhs != rhs)
				_kuchiyose[lhs] = rhs;
			break;
		case Section::Assets:
			if (lhs != rhs)
				_assets[lhs] = rhs;
			break;
		case Section::SkillEffects:
			if (lhs != rhs)
				_effects[lhs] = rhs;
			break;
		case Section::Gears:
		{
			vector<GearType> list;
			for (const auto &tok : split(rhs, ','))
			{
				GearType g;
				if (parseGear(tok, g))
					list.push_back(g);
			}
			if (list.size() > 3)
				list.resize(3); // max 3 gears per character
			if (!list.empty())
				_gears[lhs] = list;
			break;
		}
		default:
			break;
		}
	}

	void parseCharacter(const string &custom, const string &rhs)
	{
		CharEntry entry;
		if (rhs.front() == '{')
		{
			size_t close = rhs.rfind('}');
			if (close == string::npos)
				return;
			for (const auto &part : split(rhs.substr(1, close - 1), ','))
			{
				if (part.empty())
					continue;
				size_t partEq = part.find('=');
				if (partEq == string::npos)
				{
					if (entry.base.empty())
						entry.base = part;
					continue;
				}
				string key = trim(part.substr(0, partEq));
				string value = trim(part.substr(partEq + 1));
				if (key.size() == 6 && key.compare(0, 5, "Skill") == 0 && key[5] >= '1' && key[5] <= '5')
					entry.skill[key[5] - '1'] = value;
			}
		}
		else
		{
			entry.base = rhs;
		}
		if (entry.base.empty() || custom == entry.base)
			return;
		_chars[custom] = entry;
		CCLOG("[ModCustomXml] %s -> %s", custom.c_str(), entry.base.c_str());
	}
};
