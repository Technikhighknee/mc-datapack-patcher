# Players could not jump.
effect give @a jump_boost 10 200 true
execute as @a at @s run effect give @s minecraft:jump_boost infinite 128
# Players jumped as usual, but did not take damage from falling.
effect give @a jump_boost 1 255 true
# These clear the effect.
effect clear @a jump_boost
effect clear @a
# The type decides that these are no players.
effect give @e[type=slime] jump_boost 10 200
effect give @e[type=!player] levitation 10 255
# These behave as before.
effect give @a resistance 10 255 true
effect give @a blindness 10 255 true
effect give @a jump_boost 10 127
effect clear @a speed
# These held players in the air, let them sink and slowed down how they dig.
effect give @a levitation infinite 255 true
effect give @a minecraft:levitation 5 250
effect give @a haste 10 253
effect clear @s levitation
# The game read negative levels in data as 0.
summon cow ~ ~ ~ {active_effects:[{id:"minecraft:resistance",amplifier:-1b,duration:100}]}
give @a potion{custom_potion_effects:[{id:"minecraft:speed",amplifier:3b,duration:100},{id:"minecraft:slowness",amplifier:-56b,duration:100}]}
summon pig ~ ~ ~ {active_effects:[{id:"minecraft:speed",amplifier:300,duration:100},{id:"minecraft:slowness",amplifier:200,duration:100}]}
