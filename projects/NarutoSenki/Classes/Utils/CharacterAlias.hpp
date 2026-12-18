#pragma once
#include "Defines.h"
#include <array>
#include <map>
#include <sstream>
#include <vector>

class CharacterAlias
{
public:
	struct Entry
	{
		string base;
		std::array<string, 5> skill;
	};

	static CharacterAlias &get()
	{
		static CharacterAlias inst;
		return inst;
	}

	static string resolve(const string &name)
	{
		auto &self = get();
		self.ensureLoaded();
		auto it = self._map.find(name);
		return it == self._map.end() ? name : it->second.base;
	}

	static bool isAlias(const string &name)
	{
		auto &self = get();
		self.ensureLoaded();
		return self._map.find(name) != self._map.end();
	}

	static string skillSource(const string &name, int n)
	{
		auto &self = get();
		self.ensureLoaded();
		auto it = self._map.find(name);
		if (it == self._map.end() || n < 1 || n > 5)
			return "";
		return it->second.skill[n - 1];
	}

	void reload()
	{
		_loaded = false;
		ensureLoaded();
	}

private:
	std::map<string, Entry> _map;
	bool _loaded = false;

	static string trim(const string &s)
	{
		size_t b = s.find_first_not_of(" \t\r\n");
		if (b == string::npos)
			return "";
		size_t e = s.find_last_not_of(" \t\r\n");
		return s.substr(b, e - b + 1);
	}

	static std::vector<string> split(const string &s, char sep)
	{
		std::vector<string> out;
		std::stringstream ss(s);
		string item;
		while (std::getline(ss, item, sep))
			out.push_back(trim(item));
		return out;
	}

	void ensureLoaded()
	{
		if (_loaded)
			return;
		_loaded = true;
		_map.clear();

		auto fileUtils = FileUtils::sharedFileUtils();
		string path = fileUtils->fullPathForFilename("Characters.lua");
		if (!fileUtils->isFileExist(path))
			return;

		unsigned long size = 0;
		unsigned char *data = fileUtils->getFileData(path.c_str(), "r", &size);
		if (!data)
			return;
		string content((const char *)data, size);
		delete[] data;

		std::stringstream stream(content);
		string line;
		bool inSection = false;
		while (std::getline(stream, line))
		{
			line = trim(line);
			if (line.empty() || line.compare(0, 2, "--") == 0)
				continue;
			if (line[0] == '#')
			{
				inSection = (trim(line.substr(1)) == "Characters");
				continue;
			}
			if (inSection)
				parseLine(line);
		}
	}

	void parseLine(const string &line)
	{
		size_t eq = line.find('=');
		if (eq == string::npos)
			return;
		string custom = trim(line.substr(0, eq));
		string rhs = trim(line.substr(eq + 1));
		if (custom.empty() || rhs.empty())
			return;

		Entry entry;
		if (rhs.front() == '{')
		{
			size_t close = rhs.rfind('}');
			if (close == string::npos)
				return;
			auto parts = split(rhs.substr(1, close - 1), ',');
			for (const auto &part : parts)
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
				if (key.size() == 6 && key.compare(0, 5, "Skill") == 0 &&
					key[5] >= '1' && key[5] <= '5')
					entry.skill[key[5] - '1'] = value;
			}
		}
		else
		{
			entry.base = rhs;
		}

		if (entry.base.empty() || custom == entry.base)
			return;
		_map[custom] = entry;
		CCLOG("[CharacterAlias] %s -> %s", custom.c_str(), entry.base.c_str());
	}
};
