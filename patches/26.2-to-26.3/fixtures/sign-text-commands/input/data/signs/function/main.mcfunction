data modify block ~ ~ ~ front_text.messages[0] set value {text:"Go",click_event:{action:"run_command",command:"say hi"}}
data modify block ~ ~ ~ front_text.messages[0] set value {text:"Go"}
data merge block ~ ~ ~ {front_text:{messages:[{click_event:{action:"run_command",command:"say hi"}},"","",""]}}
data modify block ~ ~ ~ front_text.messages[1] set value "plain"
