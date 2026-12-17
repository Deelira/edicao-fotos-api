# AL Vision — API de Edição de Fotos

Produto do Alisson Lira, pacote adicional do sistema Live Fotos: edição automática de imagem para fotógrafos — presets profissionais com curva tonal, split tone, HSL seletivo, grão de filme, vinheta e nitidez, mais marca d'água. O mesmo motor de cor roda no painel de teste, no popup do painel do fotógrafo e nesta API. API separada: o sistema principal consulta esta API quando o fotógrafo contrata o pacote de edição.

## Painel visual de teste
Abra `/` ou `/painel` do serviço (ex.: `http://localhost:3000/`): suba a foto — ela aparece **inteira, sem corte**, na proporção original — escolha o preset, compare antes/depois arrastando a barrinha e baixe. A edição do painel roda no navegador com o mesmo motor da API. `GET /api` lista os presets em JSON. O mesmo painel está em `index.html` na raiz para GitHub Pages.

## Presets
`original` · `natural-pro` (Natural Pro) · `editorial` (Editorial) · `retrato-luz` (Retrato & Luz) · `casamento-fineart` (Casamento Fine Art) · `hora-dourada` (Hora Dourada) · `cinema` (Cinema) · `festa-flash` (Festa & Flash) · `pb-classico` (P&B Clássico)

Nomes antigos continuam aceitos como apelido: `natural`, `vibrante`, `quente`, `frio`, `casamento`, `festa`, `preto-e-branco`.

## Uso

Por URL da imagem:
```bash
curl -X POST https://SEU-SERVICO.onrender.com/editar \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://exemplo.com/foto.jpg","preset":"casamento-fineart","marca":"@fotografo"}' \
  -o foto-editada.jpg
```

Enviando o arquivo direto:
```bash
curl -X POST --data-binary @foto.jpg \
  "https://SEU-SERVICO.onrender.com/editar?preset=cinema&marca=@fotografo" \
  -o foto-editada.jpg
```

Opções: `preset`, `marca` (texto da marca d'água, proporcional à foto), `intensidade` (0–100, padrão 100), `posicao` (posição da marca: `centro`, `inferior-esquerdo` — padrão —, `inferior-direito`, `superior-esquerdo`, `superior-direito`; também aceito como `posicaoMarca`), `qualidade` (JPEG, padrão 92), `larguraMax` (redimensiona se maior). Resposta: JPEG editado. `GET /` lista os presets; `GET /saude` confere se está no ar.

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
