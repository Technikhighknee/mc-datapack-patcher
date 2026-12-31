tellraw @a "sweeping scute"
attribute @s generic.max_health base get
enchant @s sharpness 5
enchant @s sweeping 3
enchant @s minecraft:sweeping
attribute @e[type=horse,limit=1] horse.jump_strength base set 1.0
attribute @s minecraft:generic.max_health modifier add 0-0-0-0-1 bonus 4 add
attribute @s generic.movement_speed modifier add 0-0-0-0-2 multiply 0.1 multiply
attribute @s generic.movement_speed modifier add 0-0-0-0-3 add 0.1 multiply_base
attribute @s generic.movement_speed modifier remove 0-0-0-0-3
scoreboard objectives add scute minecraft.used:minecraft.scute "scute"
scoreboard objectives add stick minecraft.used:minecraft.stick
