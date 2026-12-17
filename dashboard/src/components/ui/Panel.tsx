import { Card, type CardProps } from '@juninmd/sonido';

/** Card sólido do Sonido com o respiro do app (.panel): a superfície padrão de cada bloco de tela. */
export function Panel({ className, as = 'section', ...rest }: Omit<CardProps, 'surface' | 'padding'>) {
  return <Card surface="solid" padding="md" as={as} className={className ? `panel ${className}` : 'panel'} {...rest} />;
}
