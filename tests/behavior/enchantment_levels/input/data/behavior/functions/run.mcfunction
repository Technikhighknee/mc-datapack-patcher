summon item 1 100 1 {NoGravity:1b,Tags:["book"],Item:{id:"minecraft:enchanted_book",Count:1b,tag:{StoredEnchantments:[{id:"minecraft:sharpness",lvl:4s}]}}}
summon item 2 100 1 {NoGravity:1b,Tags:["sword"],Item:{id:"minecraft:iron_sword",Count:1b,tag:{Enchantments:[{id:"minecraft:unbreaking",lvl:2s}]}}}
summon item 3 100 1 {NoGravity:1b,Tags:["plain"],Item:{id:"minecraft:stick",Count:1b}}
execute store result storage behavior:result book int 1 run data get entity @e[tag=book,limit=1] Item.tag.StoredEnchantments[0].lvl
execute store result storage behavior:result sword int 1 run data get entity @e[tag=sword,limit=1] Item.tag.Enchantments[0].lvl
execute store result storage behavior:result plain int 1 run data get entity @e[tag=plain,limit=1] Item.tag.Enchantments[0].lvl
execute store success storage behavior:result has_level int 1 if data entity @e[tag=sword,limit=1] Item.tag.Enchantments[0].lvl
data modify storage behavior:data copied set from entity @e[tag=sword,limit=1] Item.tag.Enchantments[0].lvl
data modify entity @e[tag=book,limit=1] Item.tag.StoredEnchantments[0].lvl set value 3s
execute store result storage behavior:result changed int 1 run data get entity @e[tag=book,limit=1] Item.tag.StoredEnchantments[0].lvl
setblock 0 100 0 chest{Items:[{Slot:0b,id:"minecraft:iron_sword",Count:1b,tag:{Enchantments:[{id:"minecraft:vanishing_curse",lvl:1s}]}},{Slot:1b,id:"minecraft:iron_sword",Count:1b,tag:{Enchantments:[{id:"minecraft:mending",lvl:1s}]}}]}
data remove block 0 100 0 Items[{tag:{Enchantments:[{id:"minecraft:vanishing_curse"}]}}]
execute store result storage behavior:result left int 1 if data block 0 100 0 Items[]
execute store result storage behavior:result copied int 1 run data get storage behavior:data copied
execute store success storage behavior:result lacks_level int 1 unless data entity @e[tag=plain,limit=1] Item.tag.Enchantments[0].lvl
execute store success storage behavior:result plain_level int 1 if data entity @e[tag=plain,limit=1] Item.tag.Enchantments[0].lvl
execute store result storage behavior:result not_lacking int 1 unless data entity @e[tag=sword,limit=1] Item.tag.Enchantments[0].lvl
data modify storage behavior:data books set value ["minecraft:protection"]
data modify entity @e[tag=book,limit=1] Item.tag.StoredEnchantments[0].id set from storage behavior:data books[0]
execute store success storage behavior:result is_protection int 1 if data entity @e[tag=book,limit=1] Item.tag.StoredEnchantments[{id:"minecraft:protection",lvl:3s}]
execute store success storage behavior:result is_sharpness int 1 if data entity @e[tag=book,limit=1] Item.tag.StoredEnchantments[{id:"minecraft:sharpness",lvl:3s}]
data modify entity @e[tag=sword,limit=1] Item.tag.Enchantments[0].id set value "minecraft:looting"
data modify storage behavior:result name set from entity @e[tag=sword,limit=1] Item.tag.Enchantments[0].id
data modify entity @e[tag=plain,limit=1] Item.tag.Enchantments[0].id set value "minecraft:looting"
data modify entity @e[tag=plain,limit=1] Item.tag.Enchantments set value [{}]
