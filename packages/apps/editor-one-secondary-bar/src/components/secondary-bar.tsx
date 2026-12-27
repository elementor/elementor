import * as React from 'react';
import { ArrowUpRightIcon } from '@elementor/icons';
import { Chip, Link, Stack, withDirection } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { SECONDARY_BAR_ICON_ACTIONS_GAP_PX } from '../constants';
import { NAV_AREAS, trackNavClick } from '../tracking';
import { type GuidedToursConfig, type SecondaryBarConfig } from '../types';
import { AddonsMenu } from './addons-menu';
import { FinderButton } from './finder-button';
import { GuidedToursButton } from './guided-tours-button';

type Props = {
	config: SecondaryBarConfig;
};

const DirectionalArrowIcon = withDirection( ArrowUpRightIcon );

const getTabSx = ( isActive: boolean ) => {
	const boxShadow = isActive ? 'inset 0 -3px 0 currentColor' : 'none';
	const color = isActive ? 'text.primary' : 'text.secondary';

	return {
		display: 'inline-flex',
		alignItems: 'center',
		flexShrink: 0,
		px: 2,
		whiteSpace: 'nowrap',
		typography: 'body2',
		color,
		fontWeight: isActive ? 'fontWeightMedium' : 'fontWeightRegular',
		boxShadow,
		'&:visited': {
			color,
		},
		'&:hover, &:focus, &:active': {
			color: 'text.primary',
			boxShadow,
		},
		'&:focus:not(:focus-visible)': {
			outline: 'none',
		},
		'&:focus-visible': {
			outline: '2px solid',
			outlineOffset: '-2px',
		},
	};
};

const hasGuidedTours = ( guidedTours: SecondaryBarConfig[ 'guided_tours' ] ): guidedTours is GuidedToursConfig =>
	Boolean( guidedTours && 'items' in guidedTours && guidedTours.items.length );

export function SecondaryBar( { config }: Props ) {
	/* translators: %s: Admin section name. */
	const navLabel = sprintf( __( '%s section', 'elementor' ), config.label );
	const guidedTours = hasGuidedTours( config.guided_tours ) ? config.guided_tours : null;
	const iconActionsVisible = config.is_finder_available || guidedTours !== null;

	return (
		<Stack
			component="nav"
			direction="row"
			sx={ {
				height: 48,
				borderBlockEnd: '1px solid',
				borderColor: 'divider',
				bgcolor: 'background.paper',
			} }
			aria-label={ navLabel }
		>
			<Stack direction="row" sx={ { flex: 1, minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none' } }>
				{ config.tabs.map( ( tab ) => (
					<Link
						key={ tab.id }
						href={ tab.url }
						underline="none"
						aria-current={ tab.is_active ? 'page' : undefined }
						sx={ getTabSx( tab.is_active ) }
						onClick={ () => trackNavClick( tab.event_id, NAV_AREAS.CONTEXTUAL_NAV ) }
					>
						{ tab.label }
						{ tab.opens_in_app && <DirectionalArrowIcon fontSize="tiny" sx={ { ml: 0.5 } } /> }
						{ tab.tag && (
							<Chip size="tiny" shape="rounded" variant="outlined" label={ tab.tag } sx={ { ml: 1 } } />
						) }
					</Link>
				) ) }
			</Stack>
			<Stack alignItems="stretch" direction="row" sx={ { flexShrink: 0 } }>
				{ config.addons.length > 0 && <AddonsMenu addons={ config.addons } /> }
				{ iconActionsVisible && (
					<Stack
						alignItems="stretch"
						direction="row"
						sx={ { flexShrink: 0, gap: `${ SECONDARY_BAR_ICON_ACTIONS_GAP_PX }px` } }
					>
						{ config.is_finder_available && (
							<FinderButton
								withLeadingInset={ config.addons.length === 0 }
								withTrailingInset={ guidedTours === null }
							/>
						) }
						{ guidedTours && <GuidedToursButton guidedTours={ guidedTours } /> }
					</Stack>
				) }
			</Stack>
		</Stack>
	);
}
