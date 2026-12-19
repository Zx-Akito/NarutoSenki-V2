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
-- Tambahkan path plist sprite sumber setelah koma agar frame monster juga dimuat saat match.

NarutoRikudouDogs = Dogs, Unit/Ninja/Kakashi/Kakashi_Skill.plist
NarutoRikudouFudonSRK = FutonSRK, Unit/Ninja/Naruto/Naruto_Skill.plist
NarutoRikudouFudonSRK2 = FutonSRK2, Unit/Ninja/Naruto/Naruto_Skill.plist
NarutoRikudouKuramaHead = FakeDeidara, Unit/Ninja/Deidara/Deidara.plist
NarutoRikudouShukakuHead = FakeDeidara, Unit/Ninja/Deidara/Deidara.plist
NarutoRikudouSansyoGreen = SansyoGreen, Unit/Ninja/Orochimaru/Orochimaru_Skill.plist
NarutoRikudouSansyoBlue = SansyoBlue, Unit/Ninja/Orochimaru/Orochimaru_Skill.plist
NarutoRikudouSansyoRed = SansyoRed, Unit/Ninja/Orochimaru/Orochimaru_Skill.plist
NarutoRikudouThunderWave = ThunderWave, Unit/Ninja/Kakashi/Kakashi_Skill.plist
NarutoRikudouSteam = Steam, Unit/Ninja/Kisame/Kisame_Skill.plist
NarutoRikudouTuji = Tuji, Unit/Ninja/Tsunade/Tsunade_Skill.plist
NarutoRikudouTuji2 = Tuji2, Unit/Ninja/Hiruzen/Hiruzen_Skill.plist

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
