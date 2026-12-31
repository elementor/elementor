import * as React from 'react';
import { Children, type PropsWithChildren, type ReactNode, useEffect, useId, useRef } from 'react';
import { CollapseIcon, type CollapsibleValue, getCollapsibleValue, SectionRefContext } from '@elementor/editor-ui';
import { Box, Collapse, Divider, ListItemButton, ListItemText, Stack, type Theme } from '@elementor/ui';

import { useStateByElement } from '../hooks/use-state-by-element';
import { type Removable, RemovableButton } from './removable';

// The chevron sits before the title, inset from the panel edge; the section content starts where the title does,
// so the titles line up with the field labels. A section without a chevron (e.g. a hidden removable part) keeps
// its space, so the titles of all sections line up too.
const HEADER_INSET = 1;
const CHEVRON_SIZE = 16;
const CHEVRON_GAP = 0.5;
const CONTENT_PADDING = 2;
const contentPaddingStart = ( theme: Theme ) =>
	`calc(${ theme.spacing( HEADER_INSET + CHEVRON_GAP ) } + ${ CHEVRON_SIZE }px)`;

type Props = PropsWithChildren< {
	title: string;
	defaultExpanded?: boolean;
	titleEnd?: CollapsibleValue< ReactNode | string >;
	titleActions?: ReactNode;
	unmountOnExit?: boolean;
	action?: { component: ReactNode; onClick: () => void };
	// Opens the section and scrolls it into view, then calls `onRevealed`.
	reveal?: boolean;
	onRevealed?: () => void;
	removable?: Removable | null;
} >;

export function Section( {
	title,
	children,
	defaultExpanded = false,
	titleEnd,
	titleActions,
	unmountOnExit = true,
	action,
	reveal = false,
	onRevealed,
	removable,
}: Props ) {
	const [ isOpen, setIsOpen ] = useStateByElement( title, !! defaultExpanded );
	const ref = useRef< HTMLElement >( null );
	const labelRef = useRef< HTMLDivElement >( null );
	const isDisabled = !! action;
	const isHidden = removable?.isShown === false;
	const collapsible = ! removable || ( removable.isShown && Children.count( children ) > 0 );

	const onRevealedRef = useRef( onRevealed );
	const hasRevealedRef = useRef( false );

	onRevealedRef.current = onRevealed;

	// Runs once per reveal request, however often the section re-renders before the request is cleared.
	useEffect( () => {
		if ( ! reveal ) {
			hasRevealedRef.current = false;

			return;
		}

		if ( hasRevealedRef.current ) {
			return;
		}

		hasRevealedRef.current = true;

		if ( ! isDisabled && ! isOpen ) {
			setIsOpen( true );
		}

		labelRef.current?.scrollIntoView?.( { block: 'start' } );
		onRevealedRef.current?.();
	}, [ reveal, isDisabled, isOpen, setIsOpen ] );

	const handleClick = () => {
		if ( ! collapsible ) {
			return;
		}

		if ( isDisabled ) {
			action?.onClick();
		} else {
			setIsOpen( ! isOpen );
		}
	};

	const handleRemovableToggle = ( isKeyboard: boolean ) => {
		if ( isHidden ) {
			setIsOpen( true );
		}

		removable?.onToggle( isKeyboard );
	};

	const id = useId();
	const labelId = `label-${ id }`;
	const contentId = `content-${ id }`;

	const header = (
		<ListItemButton
			ref={ labelRef }
			id={ labelId }
			aria-controls={ collapsible ? contentId : undefined }
			aria-label={ `${ title } section` }
			onClick={ handleClick }
			tabIndex={ collapsible ? undefined : -1 }
			// The header reads as a heading, not a button: no ripple on press and no hover background.
			disableRipple
			sx={ {
				'&:hover': { backgroundColor: 'transparent' },
				paddingInlineStart: HEADER_INSET,
				...( ! collapsible && { cursor: 'default' } ),
				...( removable && { flexGrow: 1, paddingInlineEnd: 1 } ),
			} }
		>
			<Box
				sx={ {
					display: 'flex',
					flexShrink: 0,
					height: CHEVRON_SIZE,
					marginInlineEnd: CHEVRON_GAP,
					width: CHEVRON_SIZE,
				} }
			>
				{ collapsible && (
					<CollapseIcon open={ isOpen } color="secondary" fontSize="tiny" disabled={ isDisabled } />
				) }
			</Box>
			<Stack direction="row" alignItems="center" justifyItems="start" flexGrow={ 1 } gap={ 0.5 }>
				<ListItemText
					secondary={ title }
					secondaryTypographyProps={ {
						color: isHidden ? 'text.tertiary' : 'text.primary',
						variant: 'caption',
						fontWeight: 'bold',
					} }
					sx={ { flexGrow: 0, flexShrink: 1, marginInlineEnd: 1 } }
				/>
				{ getCollapsibleValue( titleEnd, isOpen ) }
				{ titleActions && (
					<Stack
						direction="row"
						alignItems="center"
						onClick={ ( event: React.MouseEvent ) => event.stopPropagation() }
					>
						{ titleActions }
					</Stack>
				) }
			</Stack>
			{ action?.component }
		</ListItemButton>
	);

	return (
		<>
			{ removable ? (
				<Stack direction="row" alignItems="center" sx={ { paddingInlineEnd: 2 } }>
					{ header }
					<RemovableButton { ...removable } onToggle={ handleRemovableToggle } />
				</Stack>
			) : (
				header
			) }
			<Collapse
				id={ contentId }
				aria-labelledby={ labelId }
				in={ collapsible && isOpen }
				timeout="auto"
				unmountOnExit={ unmountOnExit }
			>
				<SectionRefContext.Provider value={ ref }>
					<Stack
						ref={ ref }
						gap={ 2.5 }
						p={ CONTENT_PADDING }
						sx={ { paddingInlineStart: contentPaddingStart } }
						aria-label={ `${ title } section content` }
					>
						{ children }
					</Stack>
				</SectionRefContext.Provider>
			</Collapse>
			<Divider />
		</>
	);
}
