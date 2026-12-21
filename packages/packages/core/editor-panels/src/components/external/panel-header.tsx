import * as React from 'react';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { Box, type BoxProps, styled } from '@elementor/ui';

const Header = styled( Box )( ( { theme } ) => ( {
	height: theme?.spacing( 6 ) || '48px',
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	gap: theme?.spacing( 0.5 ) || '4px',
} ) );

type PanelHeaderProps = BoxProps & {
	/**
	 * Draw a 1px rule under the header row when the Editor Experience is on.
	 * It sits inside the 48px row so it lines up with the rule under the sidebar rail's first tool row.
	 * Leave it off for panels that already draw their own line under the header.
	 */
	divider?: boolean;
};

export default function PanelHeader( { children, sx, divider = false, ...props }: PanelHeaderProps ) {
	const sidebarChrome = isEditorExperienceEnabled();

	return (
		<>
			<Header
				component="header"
				sx={ {
					...( sidebarChrome
						? {
								justifyContent: 'flex-start',
								width: '100%',
								boxSizing: 'border-box',
								p: 1,
								pl: 2,
								...( divider ? { borderBottom: 1, borderColor: 'divider' } : {} ),
						  }
						: {} ),
					...sx,
				} }
				{ ...props }
			>
				{ children }
			</Header>
		</>
	);
}
