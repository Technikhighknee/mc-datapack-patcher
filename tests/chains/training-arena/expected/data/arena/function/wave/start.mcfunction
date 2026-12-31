# Spawns the boss of the current wave
execute as @a[tag=arena.player] run attribute @s minecraft:max_health modifier add minecraft:6f1a3d52-9c0e-4b1f-8a77-2d5c1e9b0a11 4 add_value
summon minecraft:zombie ~ ~ ~ {CustomName:'{"text":"Arena Boss"}',attributes:[{id:"minecraft:max_health",base:80.0d}],HandItems:[{id:"minecraft:iron_sword",count:1,components:{"minecraft:custom_model_data":{floats:[1001]}}},{}]}
execute if score #arena arena.wave matches 5.. run summon minecraft:spruce_boat ~ ~ ~5 {}
function arena:wave/reward
