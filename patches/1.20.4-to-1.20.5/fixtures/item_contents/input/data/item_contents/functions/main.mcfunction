# Checks ignore everything that they do not mention.
clear @s shulker_box{BlockEntityTag:{Items:[{tag:{example:{placed:1b}}}]}}
clear @s chest{BlockEntityTag:{Items:[{Slot:3b,id:"minecraft:stone",Count:2b}]}}
clear @s bundle{Items:[{}],Example:1}
clear @s firework_rocket{Fireworks:{Explosions:[{Flicker:1b}]}}
clear @s firework_rocket{Fireworks:{Flight:2b}}
clear @s firework_star{Explosion:{Type:1b}}

# These numbers were 0 if they were missing.
give @s shulker_box{BlockEntityTag:{Items:[{id:"minecraft:stone",Count:1b}]}}
give @s beehive{BlockEntityTag:{Bees:[{EntityData:{id:"minecraft:bee"}}]}}
setblock ~ ~ ~ beehive{Bees:[{EntityData:{id:"minecraft:bee"},TicksInHive:5}]}
