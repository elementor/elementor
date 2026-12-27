import * as React from 'react';
import { WidgetsIcon } from '@elementor/icons';
import { Box, ButtonBase, IconButton, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { isPanelDragging } from '../drag-state';
import { endTileDrag, isDraggableTile, startTileDrag } from '../utils/drag-element';
import { type ElementTile as ElementTileData } from '../utils/group-widgets';
import { canInsertElements, insertElement } from '../utils/insert-element';
import { setDragPreview } from '../utils/set-drag-preview';
import { getAtomicAddContext } from '../utils/tracking';

const ICON_SIZE = 28;

const TITLE_SX = {
	maxWidth: '100%',
	textAlign: 'center',
	'&.MuiTypography-root': { fontSize: 11, letterSpacing: 0 },
};

export const LOCK_CLASS = 'e-atomic-tile-lock';
const PREVIEW_CLASS = 'e-atomic-tile-preview';
export const DRAG_PREVIEW_CLASS = 'e-atomic-tile-drag-preview';

export const NEW_BADGE_CLASS = 'e-atomic-tile-new-badge';

// Figma "Editor / Atomic Widget / New badge": 26x14, radius 2, 9px medium. Legacy keeps its own `.e-widget-new-badge` styles.
const NEW_BADGE_SX = {
	position: 'absolute',
	top: 4,
	insetInlineEnd: 4,
	boxSizing: 'border-box',
	minWidth: 26,
	maxWidth: 'calc(100% - 8px)',
	height: 14,
	px: 0.5,
	display: 'inline-flex',
	alignItems: 'center',
	justifyContent: 'center',
	overflow: 'hidden',
	textOverflow: 'ellipsis',
	whiteSpace: 'nowrap',
	borderRadius: '2px',
	backgroundColor: '#EAF1FF',
	color: '#356FDD',
	fontSize: 9,
	fontWeight: 500,
	lineHeight: 1,
	letterSpacing: 0,
	pointerEvents: 'none',
};

const LOCK_SX = {
	position: 'absolute',
	top: 8,
	insetInlineEnd: 8,
	// `&&` doubles the generated class so (0,2,0) beats the eicons `font-size: inherit` rule regardless of order.
	'&&': { fontSize: 14 },
	lineHeight: 1,
	color: 'text.disabled',
};

const FAVORITE_CLASS = 'e-atomic-tile-favorite';
const FAVORITE_HOVER_DELAY = '0.5s';

const FAVORITE_SX = {
	position: 'absolute',
	top: 8,
	insetInlineStart: 8,
	p: 0.25,
	opacity: 0,
	'&&': { fontSize: 14 },
	'&:focus-visible, &.is-favorite': { opacity: 1 },
};

type ElementTileProps = {
	tile: ElementTileData;
	groupId: string;
	isFavorite?: boolean;
	isSearchResult?: boolean;
	onToggleFavorite?: ( tile: ElementTileData ) => void;
};

export function ElementTile( {
	tile,
	groupId,
	isFavorite = false,
	isSearchResult = false,
	onToggleFavorite,
}: ElementTileProps ) {
	const isLocked = !! tile.promotionType;

	const openPromotion = ( event: React.MouseEvent< HTMLElement > ) => {
		document.dispatchEvent(
			new CustomEvent( `${ tile.promotionType }-promotion:open`, {
				detail: { target: event.currentTarget, title: tile.title },
			} )
		);
	};

	const onClick = ( event: React.MouseEvent< HTMLElement > ) => {
		if ( isLocked ) {
			openPromotion( event );

			return;
		}

		if ( ! isPanelDragging() && canInsertElements() ) {
			insertElement( tile, getAtomicAddContext( groupId, isSearchResult, 'click' ) );
		}
	};

	const draggable = isDraggableTile( tile );

	const onDragStart = ( event: React.DragEvent< HTMLElement > ) => {
		setDragPreview( event, DRAG_PREVIEW_CLASS );
		startTileDrag( tile, event, getAtomicAddContext( groupId, isSearchResult, 'drag' ) );
	};

	const canFavorite = ! isLocked && tile.favoritable !== false && !! onToggleFavorite;
	const favoriteLabel = isFavorite
		? __( 'Remove from Favorites', 'elementor' )
		: __( 'Add to Favorites', 'elementor' );

	return (
		<Box
			sx={ {
				position: 'relative',
				display: 'flex',
				minWidth: 0,
				'&:hover': {
					[ `& .${ FAVORITE_CLASS }` ]: { opacity: 1, transition: `opacity 0s ${ FAVORITE_HOVER_DELAY }` },
				},
			} }
		>
			<ButtonBase
				onClick={ onClick }
				draggable={ draggable }
				onDragStart={ draggable ? onDragStart : undefined }
				onDragEnd={ draggable ? endTileDrag : undefined }
				data-nav-item="tile"
				data-group-id={ groupId }
				data-el-type={ tile.elType }
				data-widget-type={ tile.widgetType }
				sx={ {
					flexDirection: 'column',
					justifyContent: 'flex-start',
					minWidth: 0,
					flex: 1,
					gap: 0.5,
					p: 0.5,
					borderRadius: 1,
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
					'&:hover, &.Mui-focusVisible': {
						[ `& .${ PREVIEW_CLASS }` ]: { backgroundColor: 'action.selected' },
						[ `& .${ LOCK_CLASS }` ]: { color: 'promotion.main' },
					},
					[ `&.${ DRAG_PREVIEW_CLASS }` ]: {
						backgroundColor: 'background.paper',
						border: 1,
						borderColor: 'divider',
						boxSizing: 'border-box',
						outline: 'none',
						// The drag starts mid-ripple from the mousedown; keep it out of the copied ghost.
						'& .MuiTouchRipple-root': { display: 'none' },
						[ `& .${ PREVIEW_CLASS }` ]: { backgroundColor: 'action.selected' },
					},
				} }
			>
				<Stack
					className={ PREVIEW_CLASS }
					alignItems="center"
					justifyContent="center"
					sx={ {
						position: 'relative',
						width: '100%',
						height: 72,
						borderRadius: 1,
						backgroundColor: 'action.hover',
						transition: 'background-color 0.3s',
					} }
				>
					{ isLocked && (
						<Box
							component="i"
							className={ `eicon-lock-thin ${ LOCK_CLASS }` }
							role="img"
							aria-label={ __( 'Upgrade', 'elementor' ) }
							sx={ LOCK_SX }
						/>
					) }
					{ tile.isNew && ! isLocked && (
						<Box
							component="span"
							className={ `${ NEW_BADGE_CLASS } e-widget-new-badge` }
							sx={ NEW_BADGE_SX }
						>
							{ __( 'New', 'elementor' ) }
						</Box>
					) }
					{ tile.icon ? (
						<i className={ tile.icon } aria-hidden="true" style={ { fontSize: ICON_SIZE } } />
					) : (
						<WidgetsIcon sx={ { fontSize: ICON_SIZE } } />
					) }
				</Stack>
				<Typography variant="caption" color="text.secondary" sx={ TITLE_SX }>
					{ tile.title }
				</Typography>
			</ButtonBase>
			{ canFavorite && (
				<IconButton
					size="tiny"
					className={ `${ FAVORITE_CLASS } ${ isFavorite ? 'is-favorite' : '' }` }
					aria-label={ favoriteLabel }
					aria-pressed={ isFavorite }
					onClick={ () => onToggleFavorite( tile ) }
					sx={ FAVORITE_SX }
				>
					<i className={ isFavorite ? 'eicon-star' : 'eicon-star-o' } aria-hidden="true" />
				</IconButton>
			) }
		</Box>
	);
}
