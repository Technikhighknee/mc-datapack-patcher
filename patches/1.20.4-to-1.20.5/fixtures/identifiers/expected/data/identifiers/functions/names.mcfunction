tellraw @a "sweeping scute"
attribute @s generic.max_health base get
enchant @s sharpness 5
enchant @s sweeping_edge 3
enchant @s minecraft:sweeping_edge
attribute @e[type=horse,limit=1] generic.jump_strength base set 1.0
attribute @s minecraft:generic.max_health modifier add 0-0-0-0-1 bonus 4 add_value
attribute @s generic.movement_speed modifier add 0-0-0-0-2 multiply 0.1 add_multiplied_total
attribute @s generic.movement_speed modifier add 0-0-0-0-3 add 0.1 add_multiplied_base
attribute @s generic.movement_speed modifier remove 0-0-0-0-3
scoreboard objectives add scute minecraft.used:minecraft.turtle_scute "scute"
scoreboard objectives add stick minecraft.used:minecraft.stick
