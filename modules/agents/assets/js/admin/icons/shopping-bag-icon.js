import { forwardRef } from 'react';
import SvgIcon from '@elementor/ui/SvgIcon';

export const ShoppingBagIcon = forwardRef( ( props, ref ) => {
	return (
		<SvgIcon viewBox="0 0 24 24" { ...props } ref={ ref }>
			<g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
				<path d="M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304z" />
				<path d="M9 11v-5a3 3 0 0 1 6 0v5" />
			</g>
		</SvgIcon>
	);
} );
