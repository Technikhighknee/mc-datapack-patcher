scoreboard objectives add datapack_patcher dummy
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:farmer"}}] run scoreboard players set #value datapack_patcher 0
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:fisherman"}}] run scoreboard players set #value datapack_patcher 0
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:shepherd"}}] run scoreboard players set #value datapack_patcher 0
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:fletcher"}}] run scoreboard players set #value datapack_patcher 0
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:librarian"}}] run scoreboard players set #value datapack_patcher 1
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:cartographer"}}] run scoreboard players set #value datapack_patcher 1
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:cleric"}}] run scoreboard players set #value datapack_patcher 2
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:armorer"}}] run scoreboard players set #value datapack_patcher 3
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:weaponsmith"}}] run scoreboard players set #value datapack_patcher 3
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:toolsmith"}}] run scoreboard players set #value datapack_patcher 3
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:butcher"}}] run scoreboard players set #value datapack_patcher 4
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:leatherworker"}}] run scoreboard players set #value datapack_patcher 4
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:nitwit"}}] run scoreboard players set #value datapack_patcher 5
execute store result score @s Profession as @s if entity @s[nbt={VillagerData:{profession:"minecraft:none"}}] run scoreboard players set #value datapack_patcher -1
