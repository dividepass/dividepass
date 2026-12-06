import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Volta a rolagem para o topo a cada troca de rota.
 *
 * Sem isto a navegação dentro do app parecia "quebrada": ao abrir outra tela
 * a pessoa continuava na mesma altura da página anterior e precisava rolar
 * para cima para ver o título da página nova.
 *
 * Rola a janela (mobile, onde a página toda rola) e também os contêineres
 * internos marcados com `data-scroll-container` (dashboard no desktop e
 * painel admin, que rolam dentro do próprio main).
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll('[data-scroll-container]').forEach((el) => {
      el.scrollTop = 0;
    });
  }, [pathname]);

  return null;
}
