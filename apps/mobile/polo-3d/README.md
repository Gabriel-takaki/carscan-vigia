# VIGIA · Peças do Polo em 3D

[Lista das 126 peças e conjuntos por sistema](PECAS.md) · [Instalação no iPhone](../README.md#instalar-pelo-mac)

Use este acervo para reconhecer uma peça, ver a região em que costuma ficar e entender sua função. São 17 sistemas do Polo brasileiro ano-modelo 2026. Você pode consultar o acervo sem conectar o OBD2 e sem abrir o microfone.

![Catálogo com o bloco de três cilindros selecionado](../../../docs/screenshots/vigia-polo-3d.png)

## No VIGIA

1. Com um veículo cadastrado, abra **Perfil → Acervo 3D do Polo**. Na tela inicial de um Polo há outro atalho.
2. Toque em **Escolher peça**. Busque por nome ou função e combine os filtros de sistema e versão. Experimente `oleo` ou `admissao`, mesmo sem acento.
3. Arraste o modelo para girar. Aproxime com dois dedos ou com **+**. Use **Próxima** e **Anterior** para percorrer os resultados.
4. Para explorar um exemplo de falha, abra **Check-up → Demonstração → Falha simulada**. No relatório de P0171, toque em **Ver áreas em 3D**, selecione uma região e toque em **Explorar peça no acervo do Polo**. As três regiões abrem a caixa do filtro de ar, o coletor de admissão ou o bico injetor.

## No Mac, sem servidor

Com o pacote extraído, abra `VIGIA-Polo-3D.html` no navegador. Tudo o que o visualizador usa está dentro do HTML. **Baixar GLB** salva a peça atual. A pasta `modelos/` contém as 126 peças em GLB, agrupadas por sistema. Consulte `pecas.csv` na planilha ou `pecas.json` para localizar cada arquivo. Sem WebGL 2, a ilustração estática e os textos continuam disponíveis.

## Alcance dos modelos

As ilustrações são originais, feitas em Three.js e sem escala de fabricação. As posições são aproximadas. Há filtros para MPI manual, TSI manual e TSI automático. Itens marcados **Varia por versão** podem aparecer em mais de um filtro. Confira os opcionais e a aplicação pelo chassi. A [lista](PECAS.md) inclui as referências técnicas usadas para definir o recorte.

O acervo reúne os principais componentes, sem detalhar cada fixador, lado do carro ou código de reposição. O exemplo do P0171 ajuda a entender as regiões relacionadas ao código. Ele não determina qual peça falhou. O acervo funciona localmente e não acessa dados da garagem.

## Gerar o acervo a partir do código

Na raiz do repositório, com Node.js 22.12 ou superior, execute os comandos abaixo.

```sh
cd apps/mobile
npm ci
npm run polo:build
```

A compilação gera o HTML, a lista, os índices, as licenças e os arquivos GLB em `dist-polo/`. O exportador reabre cada modelo e confere seu identificador e seus limites geométricos. A pasta de saída fica fora do Git. Para editar e ver o resultado em tempo real, use `npm run polo:dev`.

### Adicionar ou alterar uma peça

- Edite as formas e a ficha em `motor.ts`, `sistemas.ts`, `chassi.ts` ou `carroceria.ts`. Preserve o identificador das peças já publicadas. Os números na lista seguem a ordem do catálogo.
- Use `kit.ts` para materiais, formas e metadados. A consulta está em `catalog.ts`, a cena em `studio.ts` e a interface em `Acervo.tsx`.
- Regere as miniaturas quando mudar as formas ou a ordem. A partir de `apps/mobile`, execute os comandos abaixo.

```sh
npx playwright install chromium
npm run polo:thumbs
npm test
npm run polo:build
npm run polo:test
cp dist-polo/PECAS.md polo-3d/PECAS.md
```

`polo:test` abre o HTML com a rede desligada, testa os controles, baixa um GLB e confere a prévia estática. Para testar os fluxos do app, instale também o WebKit com `npx playwright install webkit` e rode `npm run test:ui`.
