summon zombie ~ ~ ~ {Attributes:[{Name:"minecraft:generic.max_health",Base:40.0d,Modifiers:[{UUID:[I;0,1,0,2],Name:"generic.maxHealth",Amount:1.0d,Operation:0}]},{Name:"minecraft:zombie.spawn_reinforcements",Base:0d},{Name:"minecraft:generic.armor",Base:4d}]}
give @s diamond_sword{AttributeModifiers:[{AttributeName:"generic.attack_damage",Name:"generic.attackDamage",Amount:9,Operation:0,UUID:[I;-1,-7382957,2874452,1567312775]}]} 1
execute as @e[nbt={Attributes:[{Name:"minecraft:generic.movement_speed",Base:0.5d}]}] run say generic.movementSpeed
execute store result entity @s Attributes[{Name:"minecraft:generic.max_health"}].Base double 1 run scoreboard players get @s health
execute store result score @s health run data get entity @s Attributes[{Name:"minecraft:generic.armor_toughness"}].Base
data modify entity @s Attributes append value {Name:"minecraft:horse.jump_strength",Base:1.0d}
data get entity @s SelectedItem.tag.AttributeModifiers[{AttributeName:"generic.attack_speed"}].Amount
data get storage attributes:main generic.maxHealth
