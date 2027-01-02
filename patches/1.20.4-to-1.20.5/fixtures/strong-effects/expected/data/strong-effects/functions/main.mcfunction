# Players could not jump.
execute as @a run function datapack_patcher:strong-effects/main_1
execute as @a at @s run function datapack_patcher:strong-effects/main_2
# Players jumped as usual, but did not take damage from falling.
execute as @a run function datapack_patcher:strong-effects/main_3
# These clear the effect.
execute as @a run function datapack_patcher:strong-effects/main_7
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
execute as @a run function datapack_patcher:strong-effects/main_4
execute as @a run function datapack_patcher:strong-effects/main_5
execute as @a run function datapack_patcher:strong-effects/main_6
function datapack_patcher:strong-effects/main_8
# The game read negative levels in data as 0.
summon cow ~ ~ ~ {active_effects:[{id:"minecraft:resistance",amplifier:0,duration:100}]}
give @a potion[potion_contents={custom_effects:[{id:"minecraft:speed",amplifier:3b,duration:100},{id:"minecraft:slowness",amplifier:0,duration:100}]}]
summon pig ~ ~ ~ {active_effects:[{id:"minecraft:speed",amplifier:300,duration:100},{id:"minecraft:slowness",amplifier:0,duration:100}]}
