setblock ~ ~ ~ spawner{Delay:20s,SpawnData:{entity:{id:"minecraft:zombie",Health:5f}}}
summon spawner_minecart ~ ~ ~ {SpawnPotentials:[{weight:2,data:{entity:{id:"minecraft:pig"}}},{weight:1,data:{entity:{id:"minecraft:cow"}}}]}
give @s spawner{BlockEntityTag:{SpawnData:{entity:{id:"minecraft:bat"}},SpawnRange:4s}}
say {SpawnData:{id:"minecraft:pig"}}
