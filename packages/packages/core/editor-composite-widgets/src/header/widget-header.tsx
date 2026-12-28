import * as React from 'react';
import { StructureLockToggle } from '@elementor/editor-canvas';
import { getContainer, selectElement, useSelectedElementSettings } from '@elementor/editor-elements';
import { PanelHeaderTitle } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { EllipsisWithTooltip } from '@elementor/editor-ui';
import { ButtonBase, keyframes, Stack, type SxProps, type Theme, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { CompositeWidgetsEicon } from '../panel/composite-widgets-eicon';
import { type ApplyToAllState } from '../style/apply-to-all/repeated-part';
import { useApplyToAll } from '../style/apply-to-all/use-apply-to-all';
import { getRepeaterItemTitle, getSlotTitle, getUserTitle, getWidgetRootTitle } from '../sync/get-element-titles';
import { type HeaderTransition, useHeaderTransition } from './use-header-transition';

const PANEL_HEADER_INSET_X = 2;

const EASING = 'cubic-bezier(.2,.8,.2,1)';

// To a part: the widget name moves up to its small line, and the part name slides in under it.
const widgetNameMovesUp = keyframes`
	from { opacity: 0.4; transform: translateY(4px); }
	to { opacity: 1; transform: none; }
`;

const partNameSlidesIn = keyframes`
	from { opacity: 0; transform: translateX(-4px); }
	to { opacity: 1; transform: none; }
`;

// Back to the widget: its name drops from the small top line and grows into the title.
const widgetNameDropsIn = keyframes`
	from { opacity: 0.5; transform: translateY(-9px) scale(0.8); }
	to { opacity: 1; transform: none; }
`;

const ANIMATIONS: Record< Exclude< HeaderTransition, null >, Record< string, string > > = {
	'to-part': {
		widgetName: `${ widgetNameMovesUp } 300ms ${ EASING }`,
		partName: `${ partNameSlidesIn } 260ms ${ EASING } 120ms backwards`,
	},
	'to-widget': {
		title: `${ widgetNameDropsIn } 300ms ${ EASING }`,
		icon: `${ widgetNameDropsIn } 300ms ${ EASING }`,
	},
};

function animate( transition: HeaderTransition, part: string ): SxProps< Theme > {
	const animation = transition ? ANIMATIONS[ transition ][ part ] : undefined;

	if ( ! animation ) {
		return {};
	}

	return {
		animation,
		transformOrigin: 'left center',
		'@media (prefers-reduced-motion: reduce)': { animation: 'none' },
	};
}

export function WidgetHeader() {
	const sidebarChrome = isEditorExperienceEnabled();
	const { element, elementType } = useSelectedElementSettings();
	const container = element ? getContainer( element.id ) : null;
	const root = container ? findOwnerWidgetRoot( container ) : null;
	const isPartSelected = !! root && !! container && root.id !== container.id;
	const transition = useHeaderTransition( container?.id ?? '', root?.id ?? '', isPartSelected );

	if ( ! container || ! root || ! elementType ) {
		return null;
	}

	const rootTitle = getWidgetRootTitle( root.model ) ?? elementType.title;
	const sx = sidebarChrome ? undefined : { px: PANEL_HEADER_INSET_X };

	if ( ! isPartSelected ) {
		return (
			<Stack
				key={ container.id }
				direction="row"
				alignItems="center"
				gap={ 1 }
				minWidth={ 0 }
				flexGrow={ 1 }
				sx={ sx }
			>
				<Stack sx={ { color: 'text.tertiary', flexShrink: 0, ...animate( transition, 'icon' ) } }>
					<CompositeWidgetsEicon />
				</Stack>
				<EllipsisWithTooltip
					title={ rootTitle }
					as={ PanelHeaderTitle }
					sx={ animate( transition, 'title' ) }
				/>
				<HeaderLockToggle rootId={ root.id } />
			</Stack>
		);
	}

	/* translators: %s: Composite widget title. */
	const selectRootLabel = __( 'Select %s', 'elementor' ).replace( '%s', rootTitle );

	return (
		<Stack
			key={ container.id }
			direction="row"
			alignItems="center"
			gap={ 1 }
			minWidth={ 0 }
			flexGrow={ 1 }
			sx={ sx }
		>
			<Stack sx={ { color: 'text.tertiary', flexShrink: 0 } }>
				<CompositeWidgetsEicon />
			</Stack>
			<Stack minWidth={ 0 } alignItems="flex-start">
				<ButtonBase
					onClick={ () => selectElement( root.id ) }
					aria-label={ selectRootLabel }
					sx={ {
						minWidth: 0,
						maxWidth: '100%',
						color: 'text.secondary',
						transition: 'color 150ms ease',
						'&:hover, &:focus-visible': { color: 'text.primary' },
						...animate( transition, 'widgetName' ),
					} }
				>
					<EllipsisWithTooltip
						title={ rootTitle }
						as={ Typography }
						variant="caption"
						color="inherit"
						sx={ { lineHeight: '16px' } }
					/>
				</ButtonBase>
				<PartTitle
					elementId={ container.id }
					title={ getSlotTitle( container.model ) ?? getUserTitle( container.model ) ?? elementType.title }
					sx={ { maxWidth: '100%', ...animate( transition, 'partName' ) } }
				/>
			</Stack>
			<HeaderLockToggle rootId={ root.id } />
		</Stack>
	);
}

type PartTitleProps = {
	elementId: string;
	title: string;
	sx: SxProps< Theme >;
};

function PartTitle( { elementId, title, sx }: PartTitleProps ) {
	const applyToAll = useApplyToAll( elementId );

	return (
		<EllipsisWithTooltip
			title={ applyToAll && ! applyToAll.isOn ? getItemPartTitle( elementId, title, applyToAll ) : title }
			as={ PanelHeaderTitle }
			sx={ sx }
		/>
	);
}

function getItemPartTitle( elementId: string, title: string, { itemId, itemIndex }: ApplyToAllState ): string {
	const item = getContainer( itemId );
	const itemTitle = getRepeaterItemTitle( item && getUserTitle( item.model ), itemIndex );

	return itemId === elementId ? itemTitle : `${ itemTitle } - ${ title }`;
}

function HeaderLockToggle( { rootId }: { rootId: string } ) {
	return (
		<Stack sx={ { marginInlineStart: 'auto', flexShrink: 0 } }>
			<StructureLockToggle elementId={ rootId } source="header" />
		</Stack>
	);
}
