item replace entity @e[type=villager,limit=1] mob.inventory.3 with stick
execute if items entity @e[type=villager] mob.inventory.* stick run say villager.1
scoreboard players set villager.1 slots 1
tellraw @a {"selector":"@e[type=cow,limit=1]"}
tellraw @a [{"selector":"@a[name=\"a b\"]"},{"storage":"commands:a","nbt":"text","interpret":true}]
tellraw @a {"storage":"commands:a","nbt":"name","plain":true}
give @s stick[provides_banner_patterns="#minecraft:pattern_item/creeper"]
