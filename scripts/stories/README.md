# Histórias e comentários (Supabase)

O site mostra histórias e comentários guardados no Supabase. Tudo o que alguém envia fica **pendente** até tu aprovares. Ninguém, através do site, consegue editar ou apagar nada.

## 1. Preparar (só uma vez)

1. Abre o teu projeto no Supabase.
2. Vai a **SQL Editor > New query**, cola o conteúdo de `supabase-community.sql` e carrega em **Run**.
   - Este ficheiro pode ser corrido mais do que uma vez sem estragar nada.
3. Numa nova query, cola `seed-stories.sql` e carrega em **Run**.
   - Isto mete no Supabase as 4 histórias que já estavam no site.
   - **Corre só uma vez.** Se correres outra vez, as histórias ficam repetidas.

O `stories-config.js` já tem o endereço e a chave pública do projeto. Não precisas de mexer nele.

## 2. Moderar (no dia a dia)

1. Vai a **Table Editor > stories** (ou **comments**).
2. Filtra por `status` = `pending`.
3. Lê cada uma.
4. Muda o `status` para `approved` (aparece no site) ou `rejected` (não aparece).

**Denúncias:** vê a tabela **reports**.
- `target_type` diz se é uma história (`story`) ou um comentário (`comment`).
- `target_id` é o `id` dessa história ou comentário.
- Para esconder alguma coisa do site, muda o `status` dela para `rejected`.

## 3. Categorias

- Para criar uma categoria nova: **Table Editor > categories > Insert row**.
  - `slug`: sem espaços nem acentos (por exemplo `perturbacao-alimentar`).
  - `label`: o nome que aparece no site (por exemplo `Perturbação alimentar`).
  - `sort_order`: a posição na lista (números mais baixos aparecem primeiro).
- Para corrigir a categoria de uma história: muda a coluna `category` na tabela **stories**.
- As histórias iniciais da Sky (Micéu Bizarro), da Sky e da Ametista ficam em "Outra"; a do Humberto fica em "Esquizofrenia".

## Notas

- Ninguém consegue editar nem apagar através do site. Só tu, no Supabase.
- Se o Supabase não responder, o site mostra as 4 histórias guardadas no ficheiro `stories-data.js` e esconde o botão de partilhar.
- A categoria é escolhida por quem escreve a história. O site não a confirma, por isso vê se faz sentido quando aprovares.
