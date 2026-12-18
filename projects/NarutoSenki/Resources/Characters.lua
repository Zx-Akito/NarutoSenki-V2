-- Characters.lua
-- Maps custom units to source characters so they reuse the source class and logic.
-- This file is read by CharacterAlias.hpp, not executed as regular Lua.
-- Lines beginning with "--" are comments; remove the prefix to activate them.
--
-- Format in the #Characters section:
--   CustomName = SourceName                      -> use the source character entirely
--   CustomName = { SourceName, Skill1 = X, ... } -> use SourceName with selected skill overrides
--
-- Custom XML (Unit/Ninja/CustomName/CustomName.xml) is preferred for sprites and stats.
-- When no custom XML exists, the source character's XML is used.
-- Unmapped original characters are unchanged.

#Characters
-- Kabuto = Kakashi
-- Kabuto = { Kakashi, Skill1 = Naruto, Skill2 = Naruto, Skill4 = Sakura }
-- Kabuto = { Naruto, Skill5 = Hiruzen }

#Buff
-- Custom Buff
#Mons
-- Custom Mons

#Projectile
-- CustomKunai = HiraishinKunai

#Kugutsu
-- Puppet
-- ThirdKazekage = Parents

#Kuchiyose
-- CustomSummon

#Ninja
-- AnimalPathAddon

#Clone
-- Hiruko = { Puppet, Id = 0, Area = 0, setMonAttack = 1 = skill01, untarget = tower, closing = dead, lock = skill01, unlock = skill02 + skill03, Attack = skill02 }
-- Area: 0 tiny, 1 near owner, 2 medium, 3 wide, Free unlimited. target only attacks that type; untarget excludes it.
-- closing = dead ends only when the clone dies; closing = timer uses XML duration.
-- Skills = Lock locks all owner skills while the clone is alive.
-- Legacy clone donor syntax remains supported: Toto = { 2 = Shizune }

#Assets
-- Kabuto_skill1.png = Naruto_skill4.png
-- HinataWar_avatar.png = Hinata_avatar.png
-- HinataWar_select.png = Choji_select.png

#Flog
-- CustomFlog = Flog

#Guardian
-- Utakata = Roshi

#SkillEffects
-- Byakugan = Bagua

#FontEffects
-- CustomFont = Heal

#Transform
-- One or more visual transform stages:
-- Minato = Minato > HokageMinato
-- Zabuza = Zabuza > ZabuzaET > Zabuza Ronin
#Gears
-- Zabuza = Gear08,Gear00,Gear06
