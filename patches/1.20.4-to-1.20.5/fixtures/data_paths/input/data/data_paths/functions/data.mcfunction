data get entity @s Health
data get storage data_paths:main players[0].name
data modify storage data_paths:main Leash set value {X:1}
data get entity @s SelectedItem.tag.wand
execute store result score @s mana run data get entity @s SelectedItem.tag.wand.mana 1
execute if data entity @s SelectedItem.tag.wand run say wand
execute unless data entity @s Inventory[{Slot:-106b}].tag.shielded run say none
execute if data entity @s Inventory[{id:"minecraft:scute",Count:2b,tag:{a:1b}}] run say two
execute store result score @s count run data get entity @s SelectedItem.Count
data get entity @s HandItems[0].tag.Damage
data get entity @s SelectedItem.tag.display.Name
data get entity @s SelectedItem.tag.Enchantments[{id:"minecraft:sharpness"}].lvl
data get block ~ ~ ~ Items[0].tag.key
data modify entity @e[type=item,limit=1] Item.tag.owner set from entity @s UUID
data modify entity @e[type=item,limit=1] Item.tag.CustomModelData set value 5
data modify entity @e[type=item,limit=1] Item.tag.display.Lore append value '{"text":"New line"}'
data modify entity @e[type=item,limit=1] Item.tag.Enchantments append value {id:"minecraft:sharpness",lvl:3s}
data modify entity @e[type=item,limit=1] Item.tag merge value {a:1b,Damage:3}
data remove entity @e[type=item,limit=1] Item.tag.owner
data remove block ~ ~ ~ Items[{Slot:0b}].tag.display.Name
execute store result entity @e[type=item,limit=1] Item.tag.level int 1 run scoreboard players get @s level
execute store result entity @e[type=item,limit=1] Item.Count byte 1 run scoreboard players get @s level
data modify entity @e[type=horse,limit=1] ArmorItem set value {id:"minecraft:iron_horse_armor",Count:1b}
data get entity @e[type=bee,limit=1] HivePos.X
data modify storage data_paths:main Items append value {Slot:0b,id:"minecraft:stick",Count:1b,tag:{wand:1b}}
data modify storage data_paths:main Items[0].tag.wand set value 2b
data modify storage data_paths:main item set from entity @s SelectedItem
data modify storage data_paths:main wand set from entity @s SelectedItem.tag.wand
function data_paths:macro with entity @s SelectedItem.tag
function data_paths:macro {item:{id:"minecraft:stick",Count:1b,tag:{a:1b}}}
# The chest of a mule starts at slot 0.
execute if data entity @e[type=mule,limit=1] Items[{Slot:5b}] run data remove entity @e[type=mule,limit=1] Items[{Slot:2b}]
# Enchantments lost their order, so the commands look for the one that exists.
execute store result score @s data_paths run data get entity @s SelectedItem.tag.StoredEnchantments[0].lvl
data modify block 0 0 0 Items[0].tag.Enchantments[0].lvl set value 1s
execute store success score @s data_paths if data entity @s SelectedItem.tag.Enchantments[0].lvl
data remove block 0 0 0 Items[{tag:{Enchantments:[{id:"minecraft:vanishing_curse"}]}}]
data modify entity @s SelectedItem.tag.StoredEnchantments[0].id set from storage data_paths:books list[0]
data modify storage data_paths:books name set from entity @s SelectedItem.tag.Enchantments[0].id
execute as @e[type=donkey] run data modify entity @s Items[2].tag.Enchantments set value [{}]
