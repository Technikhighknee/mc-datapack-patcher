summon zombie ~ ~ ~ {Attributes:[{Name:"generic.maxHealth",Base:40.0d,Modifiers:[{UUIDMost:1L,UUIDLeast:2L,Name:"generic.maxHealth",Amount:1.0d,Operation:0}]},{Name:"zombie.spawnReinforcements",Base:0d},{Name:"generic.armor",Base:4d}]}
give @s diamond_sword{AttributeModifiers:[{AttributeName:"generic.attackDamage",Name:"generic.attackDamage",Amount:9,Operation:0,UUIDMost:-7382957L,UUIDLeast:12345678901234567L}]} 1
execute as @e[nbt={Attributes:[{Name:"generic.movementSpeed",Base:0.5d}]}] run say generic.movementSpeed
execute store result entity @s Attributes[{Name:"generic.maxHealth"}].Base double 1 run scoreboard players get @s health
execute store result score @s health run data get entity @s Attributes[{Name:"generic.armorToughness"}].Base
data modify entity @s Attributes append value {Name:"horse.jumpStrength",Base:1.0d}
data get entity @s SelectedItem.tag.AttributeModifiers[{AttributeName:"generic.attackSpeed"}].Amount
data get storage attributes:main generic.maxHealth
