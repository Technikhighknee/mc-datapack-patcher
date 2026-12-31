setblock ~ ~ ~ spawner{Delay:20s,SpawnData:{id:"minecraft:zombie",Health:5f}}
summon spawner_minecart ~ ~ ~ {SpawnPotentials:[{Weight:2,Entity:{id:"minecraft:pig"}},{Weight:1,Entity:{id:"minecraft:cow"}}]}
give @s spawner{BlockEntityTag:{SpawnData:{id:"minecraft:bat"},SpawnRange:4s}}
say {SpawnData:{id:"minecraft:pig"}}
