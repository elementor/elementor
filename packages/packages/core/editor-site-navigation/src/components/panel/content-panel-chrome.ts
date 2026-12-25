const CONTENT_PANEL_INSET_SPACING = 2;
const CONTENT_PANEL_LIST_ROW_GAP = 0.5;
const CONTENT_PANEL_LIST_ROW_INSET_INLINE = 0.75;
const CONTENT_PANEL_LIST_ROW_SECONDARY_ACTION_SLOT_WIDTH = 5.5;
const CONTENT_PANEL_LIST_ROW_TITLE_FONT_SIZE = '0.75rem';
const CONTENT_PANEL_LIST_SECTION_BOTTOM_SPACING = 1;

const CONTENT_PANEL_SECTION_HEADER_PADDING_BLOCK = 1.25;
const CONTENT_PANEL_SHELL_HEADER_PADDING_BLOCK = 1;
const CONTENT_PANEL_SIDEBAR_PANEL_HEADER_PADDING_INLINE = 1;
const CONTENT_PANEL_SIDEBAR_PANEL_HEADER_PADDING_START = 2;
const CONTENT_PANEL_SECTION_HEADER_TRAILING_GAP = 0.75;
const CONTENT_PANEL_FLAT_SECTION_TOOLBAR_PADDING_BLOCK = 1.25;
const CONTENT_PANEL_SEARCH_PADDING_BLOCK = 1.5;

export const contentPanelInsetPaddingSx = {
	paddingInline: CONTENT_PANEL_INSET_SPACING,
};

export const contentPanelListRowPaddingSx = {
	...contentPanelInsetPaddingSx,
};

const contentPanelListItemSecondaryInsetSx = ( trailingActionCount: number ) => ( {
	'&& > .MuiListItemButton-root': {
		// Don't add a physical `paddingRight` here: it shares a cascade slot with `paddingInlineEnd`,
		// so a later `unset` cancels the reserved space and the title runs under the action buttons.
		paddingInlineEnd: trailingActionCount * CONTENT_PANEL_LIST_ROW_SECONDARY_ACTION_SLOT_WIDTH,
	},
} );

export function getContentPanelListItemSx( trailingActionCount: number ) {
	return {
		...contentPanelListRowPaddingSx,
		...contentPanelListItemSecondaryInsetSx( trailingActionCount ),
	};
}

export function getContentPanelListItemRowStateSx( isActive: boolean, allowRowHover: boolean ) {
	if ( isActive ) {
		return {
			'&&': {
				backgroundColor: 'action.selected',
				'&:hover': {
					backgroundColor: 'action.selected',
				},
			},
		};
	}

	if ( ! allowRowHover ) {
		return {};
	}

	return {
		'&&:hover': {
			backgroundColor: 'action.hover',
		},
	};
}

export const contentPanelHeaderStackSx = {
	width: '100%',
};

export function getContentPanelShellHeaderStackSx( sidebarPanelChrome: boolean ) {
	if ( sidebarPanelChrome ) {
		return {
			...contentPanelHeaderStackSx,
			paddingInlineEnd: CONTENT_PANEL_INSET_SPACING - CONTENT_PANEL_SIDEBAR_PANEL_HEADER_PADDING_INLINE,
			paddingInlineStart: CONTENT_PANEL_INSET_SPACING - CONTENT_PANEL_SIDEBAR_PANEL_HEADER_PADDING_START,
		};
	}

	return {
		...contentPanelHeaderStackSx,
		paddingInline: CONTENT_PANEL_INSET_SPACING,
		py: CONTENT_PANEL_SHELL_HEADER_PADDING_BLOCK,
	};
}

export const contentPanelFlatSectionToolbarRowSx = {
	flexShrink: 0,
	px: CONTENT_PANEL_INSET_SPACING,
	py: CONTENT_PANEL_FLAT_SECTION_TOOLBAR_PADDING_BLOCK,
};

export const contentPanelSearchBoxSx = {
	...contentPanelInsetPaddingSx,
	py: CONTENT_PANEL_SEARCH_PADDING_BLOCK,
};

export const contentPanelSectionHeaderSx = {
	...contentPanelInsetPaddingSx,
	py: CONTENT_PANEL_SECTION_HEADER_PADDING_BLOCK,
};

export const contentPanelSectionHeaderTrailingGap = CONTENT_PANEL_SECTION_HEADER_TRAILING_GAP;

export const contentPanelFullBleedDividerSx = {
	marginInline: 0,
	width: '100%',
};

export const contentPanelListRowTitleSx = {
	fontSize: CONTENT_PANEL_LIST_ROW_TITLE_FONT_SIZE,
};

export const contentPanelListSectionListSx = {
	display: 'flex',
	flexDirection: 'column',
	gap: CONTENT_PANEL_LIST_ROW_GAP,
	paddingBlockEnd: CONTENT_PANEL_LIST_SECTION_BOTTOM_SPACING,
};

const contentPanelListItemButtonTransparentSx = {
	backgroundColor: 'transparent',
	'&.Mui-selected': {
		backgroundColor: 'transparent',
	},
	'&.Mui-selected:hover': {
		backgroundColor: 'transparent',
	},
	'&:hover': {
		backgroundColor: 'transparent',
	},
	'&.Mui-disabled': {
		backgroundColor: 'transparent',
	},
};

export const contentPanelListItemButtonSx = {
	...contentPanelListItemButtonTransparentSx,
	justifyContent: 'flex-start',
	paddingInline: CONTENT_PANEL_LIST_ROW_INSET_INLINE,
	textAlign: 'start',
	width: '100%',
};

const EDIT_ROW_FOCUS_BORDER_WIDTH_PX = 2;
const EDIT_ROW_MIN_HEIGHT_PX = 36;

export const contentPanelEditRowButtonSx = {
	...contentPanelListItemButtonSx,
	alignItems: 'center',
	backgroundColor: 'transparent',
	boxSizing: 'border-box',
	minHeight: EDIT_ROW_MIN_HEIGHT_PX,
	py: 0,
};

export const getContentPanelEditRowIndicatorSx = ( hasError: boolean ) => ( {
	alignItems: 'center',
	border: `${ EDIT_ROW_FOCUS_BORDER_WIDTH_PX }px solid`,
	borderColor: hasError ? 'error.main' : 'secondary.main',
	borderRadius: 0.5,
	boxSizing: 'border-box',
	display: 'flex',
	flex: 1,
	minHeight: 0,
	minWidth: 0,
	px: 1,
	py: 0,
} );

export const contentPanelEditRowInputSx = {
	...contentPanelListRowTitleSx,
	backgroundColor: 'transparent',
	border: 0,
	color: 'text.secondary',
	flex: 1,
	fontFamily: 'inherit',
	lineHeight: 1.25,
	minWidth: 0,
	outline: 0,
	padding: 0,
	width: '100%',
};

export const contentPanelVisuallyHiddenSx = {
	border: 0,
	clip: 'rect(0 0 0 0)',
	height: '1px',
	margin: '-1px',
	overflow: 'hidden',
	padding: 0,
	position: 'absolute',
	whiteSpace: 'nowrap',
	width: '1px',
} as const;

export const contentPanelStaleListSx = {
	opacity: 0.5,
	pointerEvents: 'none',
	transition: 'opacity 150ms',
} as const;
