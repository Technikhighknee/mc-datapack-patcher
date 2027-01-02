# Everything below needs a manual change, so the original stays where a wrong guess is possible
give @s stick{broken
effect give @s jump_boost 10 200
effect give @s speed 10 127
particle gust_emitter ~ ~ ~
particle entity_effect ~ ~ ~ 1 1 1 1 10
data get entity @s SelectedItem.tag.HideFlags
data get entity @s SelectedItem.tag.Enchantments[0].id
execute as @a[nbt={SelectedItem:{tag:{Damage:0}}}] run say a
execute as @a[nbt={Inventory:[{tag:{Enchantments:[{id:"minecraft:mending"}]}}]}] run say a
data modify entity @e[type=arrow,limit=1] Potion set value "minecraft:poison"
data get block ~ ~ ~ Patterns[0].Pattern
data modify storage unsupported:main copy set from entity @s SelectedItem.tag
$give @s stick{HideFlags:$(flags),a:1b}
give @s iron_helmet{AttributeModifiers:[]}
data modify entity @e[type=mule,limit=1] Items append value {Slot:3b,id:"stone",Count:1b}
