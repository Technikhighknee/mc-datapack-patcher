setblock ~ ~ ~ barrel[facing=up]{Lock:"."} replace
execute if block ~ ~ ~ dropper{Lock:"Key"} run say Locked
data modify block ~ ~ ~ Lock set value "Key"
data modify block ~ ~ ~ Lock set value ""
data remove block ~ ~ ~ Lock
