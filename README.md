# AL Vision — API de Edição de Fotos

Produto do Alisson Lira, pacote adicional do sistema Live Fotos: edição automática de imagem para fotógrafos — ajuste de luz, cor, contraste e nitidez com presets por estilo e marca d'água opcional. API separada: o sistema principal consulta esta API quando o fotógrafo contrata o pacote de edição.

## Painel visual de teste
Abra `/` ou `/painel` do serviço (ex.: `http://localhost:3000/`): suba a foto, escolha preset/marca, compare antes/depois e baixe. O painel chama `POST /editar`. `GET /api` lista os presets em JSON. O mesmo painel está em `index.html` na raiz para GitHub Pages — nesse caso cole o endereço da API publicada no campo "Endereço da API".

## Presets
`natural` · `vibrante` · `quente` · `frio` · `casamento` (suave) · `festa` · `preto-e-branco`

## Uso

Por URL da imagem:
```bash
curl -X POST https://SEU-SERVICO.onrender.com/editar \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://exemplo.com/foto.jpg","preset":"casamento","marca":"@fotografo"}' \
  -o foto-editada.jpg
```

Enviando o arquivo direto:
```bash
curl -X POST --data-binary @foto.jpg \
  "https://SEU-SERVICO.onrender.com/editar?preset=vibrante&marca=@fotografo" \
  -o foto-editada.jpg
```

Opções: `preset`, `marca` (texto da marca d'água, proporcional à foto), `qualidade` (JPEG, padrão 92), `larguraMax` (redimensiona se maior). Resposta: JPEG editado. `GET /` lista os presets; `GET /saude` confere se está no ar.

## Rodar local
```bash
npm install
npm start        # porta 3000 ou $PORT
```

## Deploy gratuito (Render)
1. Suba este repositório no GitHub.
2. Na Render: New → Web Service → conecte o repositório (o `render.yaml` já configura plano free, build e start).
3. A URL pública vira o endereço da API. No plano gratuito o serviço hiberna sem uso e acorda na primeira chamada — para evento ao vivo, vale manter acordado com ping periódico ou subir de plano.

## Limites
Imagem até 25 MB; URLs internas/privadas são recusadas. Edição é automática por preset — não substitui tratamento manual foto a foto.

Criado por Alisson Lira.
