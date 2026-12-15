import * as React from 'react';
import { type PropsWithChildren, type ReactNode, type Ref, useId } from 'react';
import { CollapseIcon } from '@elementor/editor-ui';
import { Box, Chip, Collapse, Divider, List, ListItemButton, ListItemText, Stack } from '@elementor/ui';

import {
	contentPanelListSectionListSx,
	contentPanelSectionHeaderSx,
	contentPanelSectionHeaderTrailingGap,
	contentPanelStaleListSx,
} from '../content-panel-chrome';

type Props = {
	count: number;
	countChipLabel?: string;
	headerRef?: Ref< HTMLDivElement >;
	isBusy?: boolean;
	isOpen: boolean;
	onOpenChange: ( isOpen: boolean ) => void;
	sectionToolbar?: ReactNode;
	title: string;
	trailingActions?: ReactNode;
};

const sectionHeaderListItemButtonSx = {
	flexGrow: 1,
	justifyContent: 'flex-start',
	minWidth: 0,
	textAlign: 'start',
	'&:focus': { backgroundColor: 'transparent' },
	'&:hover': { backgroundColor: 'transparent' },
	'&.Mui-focusVisible': { backgroundColor: 'transparent' },
};

function getSectionHeaderAriaLabel( title: string, countLabel: string ) {
	return `${ title } (${ countLabel })`;
}

export default function CollapsibleList( {
	count,
	countChipLabel,
	headerRef,
	isBusy = false,
	isOpen,
	onOpenChange,
	sectionToolbar,
	title,
	trailingActions,
	children,
}: PropsWithChildren< Props > ) {
	const id = useId();
	const labelId = `label-${ id }`;
	const contentId = `content-${ id }`;
	const chipLabel = countChipLabel ?? count.toString();
	const sectionHeaderAriaLabel = getSectionHeaderAriaLabel( title, chipLabel );

	const handleClick = () => onOpenChange( ! isOpen );

	return (
		<>
			<Box
				sx={ {
					...contentPanelSectionHeaderSx,
					alignItems: 'center',
					display: 'flex',
					flexDirection: 'row',
					width: '100%',
				} }
			>
				<ListItemButton
					ref={ headerRef }
					id={ labelId }
					aria-controls={ contentId }
					aria-expanded={ isOpen }
					aria-label={ sectionHeaderAriaLabel }
					dense
					disableGutters
					disableRipple
					onClick={ handleClick }
					sx={ sectionHeaderListItemButtonSx }
				>
					<Stack alignItems="center" direction="row" flexGrow={ 1 } gap={ 0.5 } minWidth={ 0 } width="100%">
						<Stack alignItems="center" direction="row" flex={ 1 } gap={ 0.5 } minWidth={ 0 }>
							<ListItemText
								secondary={ title }
								secondaryTypographyProps={ {
									color: 'text.primary',
									fontWeight: 'bold',
									variant: 'caption',
								} }
								sx={ { flexGrow: 0, flexShrink: 1, marginInlineEnd: 1 } }
							/>
							<Chip label={ chipLabel } size="tiny" />
						</Stack>
						<CollapseIcon color="secondary" fontSize="tiny" open={ isOpen } sx={ { flexShrink: 0 } } />
					</Stack>
				</ListItemButton>
				{ trailingActions && (
					<Stack
						alignItems="center"
						direction="row"
						flexShrink={ 0 }
						gap={ contentPanelSectionHeaderTrailingGap }
						sx={ { marginInlineStart: 0.5 } }
					>
						{ trailingActions }
					</Stack>
				) }
			</Box>
			{ isOpen && sectionToolbar }
			<Collapse aria-labelledby={ labelId } id={ contentId } in={ isOpen } timeout="auto" unmountOnExit>
				<List
					aria-busy={ isBusy }
					dense
					disablePadding
					sx={ { ...contentPanelListSectionListSx, ...( isBusy ? contentPanelStaleListSx : {} ) } }
				>
					{ children }
				</List>
			</Collapse>
			<Divider />
		</>
	);
}
