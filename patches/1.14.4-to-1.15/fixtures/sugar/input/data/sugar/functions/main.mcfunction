recipe give @a minecraft:sugar
recipe take @a sugar
say sugar
give @s sugar
playsound minecraft:entity.parrot.imitate.zombie master @a
execute if block ~ ~ ~ #sugar:dirt_like run say #dirt_like
