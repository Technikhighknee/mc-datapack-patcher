setblock ~ ~ ~ barrel[facing=up]{Lock:"."} replace
execute if block ~ ~ ~ dropper{Lock:"Key"} run say Locked
data modify block ~ ~ ~ Lock set value "Key"
data modify block ~ ~ ~ Lock set value ""
data remove block ~ ~ ~ Lock
data modify block 1 2 3 Lock set from block 1 2 3 Items[0].components."minecraft:writable_book_content".pages[0].raw
execute store success score #locked test run data get block 1 2 3 Lock
