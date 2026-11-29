# Casos de referência

Cada arquivo JSON descreve um caso medido ou exportado do software do fabricante. Inclua o nome da fonte em `source`, um `model` no formato SpeakerModel, um `array` no formato ArrayConfig e um `venue` no formato Venue.

O campo `measurements` é uma lista de objetos com `x` e `y` em metros (posição do microfone), `frequencyHz` (centro de banda) e `splDb` (nível de pressão sonora na referência da sensibilidade cadastrada). Cada medida entre 1 e 8 kHz é comparada individualmente com tolerância de 2 dB. Guarde a potência aplicada, a calibração e as condições de medição junto da identificação da fonte.
