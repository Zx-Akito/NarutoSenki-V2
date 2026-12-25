-- ModCustomXml.lua
-- Menghubungkan karakter / mon / kugutsu / kuchiyose / effect / gear / asset / xml CUSTOM
-- (yang tidak ada di source code) ke nama yang SUDAH ADA di source code.
-- File ini dibaca langsung oleh C++ (Classes/Utils/ModCustomXml.hpp), bukan dijalankan sebagai Lua.
--
-- Karakter custom yang ada di #Characters otomatis ikut muncul acak sebagai
-- rekan (com) atau musuh, sama seperti karakter bawaan source code.
-- (Syarat: ada Unit/Ninja/<Nama>/<Nama>.xml, atau XML karakter sum

#Characters
-- Custom Characters

NarutoRikudou = Kakashi

#Mon
-- Custom Mon

NarutoRikudouDogs = Dogs
NarutoRikudouFudonSRK = FutonSRK2
NarutoRikudouKuramaHead = FakeDeidara
NarutoRikudouShukakuHead = FakeDeidara
NarutoRikudouSansyoGreen = SansyoGreen
NarutoRikudouSansyoBlue = SansyoBlue
NarutoRikudouSansyoRed = SansyoRed
NarutoRikudouThunderWave = ThunderWave
NarutoRikudouShenwei = Shenwei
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
