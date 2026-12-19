-- ModCustomXml.lua
-- Menghubungkan karakter / mon / kugutsu / kuchiyose / effect / gear / asset / xml CUSTOM
-- (yang tidak ada di source code) ke nama yang SUDAH ADA di source code.
-- File ini dibaca langsung oleh C++ (Classes/Utils/ModCustomXml.hpp), bukan dijalankan sebagai Lua.
--
-- Karakter custom yang ada di #Characters otomatis ikut muncul acak sebagai
-- rekan (com) atau musuh, sama seperti karakter bawaan source code.
-- (Syarat: ada Unit/Ninja/<Nama>/<Nama>.xml, atau XML karakter sumbernya ada.)
--
-- Format in the #Characters section:
--   CustomName = SourceName                      -> use the source character entirely
--   CustomName = { SourceName, Skill1 = X, ... } -> use SourceName with selected skill overrides
--
-- Custom XML (Unit/Ninja/CustomName/CustomName.xml) is preferred for sprites and stats.
-- When no custom XML exists, the source character's XML is used.
-- Unmapped original characters are unchanged.

#Characters
-- Custom Characters

-- Kabuto = Kakashi
-- Kabuto = { Kakashi, Skill1 = Naruto, Skill2 = Naruto, Skill4 = Sakura }
-- Kabuto = { Naruto, Skill5 = Hiruzen }
NarutoRikudou = Kakashi

#Mon
-- Custom Mon
-- XML kustom Unit/Mon/<NamaCustom>.xml akan dipakai dulu; jika tidak ada, XML sumber digunakan.
-- Monster bawaan memakai nama sumbernya langsung; tambahkan alias di sini hanya untuk nama custom.

NarutoRikudouDogs = Dogs
NarutoRikudouFudonSRK = FutonSRK
NarutoRikudouFudonSRK2 = FutonSRK2
NarutoRikudouKuramaHead = FakeDeidara
NarutoRikudouShukakuHead = FakeDeidara
NarutoRikudouSansyoGreen = SansyoGreen
NarutoRikudouSansyoBlue = SansyoBlue
NarutoRikudouSansyoRed = SansyoRed
NarutoRikudouThunderWave = ThunderWave
NarutoRikudouSteam = Steam
NarutoRikudouTuji = Tuji
NarutoRikudouTuji2 = Tuji2

#Kugutsu
-- Custom Kugutsu/Puppet
-- ThirdKazekage = Parents

#Kuchiyose
-- CustomSummon

#Assets
-- Kabuto_skill1.png = Naruto_skill4.png
-- HinataWar_avatar.png = Hinata_avatar.png
-- HinataWar_select.png = Choji_select.png


#SkillEffects
-- Byakugan = Bagua

#Gears
-- Mengatur Gear Pada GameMatch Characters Xml Tambahan

-- Zabuza = Gear08,Gear00,Gear06
