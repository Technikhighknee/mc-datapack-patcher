clear @s potion{CustomPotionColor:3}
$give @s $(item)
data modify storage warnings:main wand.tag.level set value 1
execute as @a[nbt={active_effects:[{id:"minecraft:speed",amplifier:0b}]}] run say a
give @s stick{Enchantments:[{id:"example:magic",lvl:1s}]}
particle entity_effect ~ ~ ~ 1 0.5 0 1 0
