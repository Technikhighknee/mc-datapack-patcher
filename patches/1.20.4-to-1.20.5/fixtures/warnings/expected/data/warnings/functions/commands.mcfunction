clear @s potion[potion_contents={custom_color:3}]
$give @s $(item)
data modify storage warnings:main wand.tag.level set value 1
execute as @a[nbt={active_effects:[{id:"minecraft:speed"}]}] run say a
give @s stick[enchantment_glint_override=true]
particle entity_effect{color:[1.0,0.5,0.0,1.0]} ~ ~ ~ 1 0.5 0 1 0
