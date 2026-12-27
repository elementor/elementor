import * as React from 'react';
import { useId } from 'react';
import { MenuListItem } from '@elementor/editor-ui';
import { MathFunctionIcon } from '@elementor/icons';
import { bindMenu, bindTrigger, Button, Menu, styled, usePopupState } from '@elementor/ui';

type Props< T extends string > = {
	options: T[];
	value: T;
	onClick: ( value: T ) => void;
	showPrimaryColor: boolean;
};

const optionLabelOverrides: Record< string, React.ReactNode > = {
	custom: <MathFunctionIcon fontSize="tiny" />,
};

const menuItemContentStyles = {
	display: 'flex',
	flexDirection: 'column',
	justifyContent: 'center',
};

export const UnitSelection = < T extends string >( { options, value, onClick, showPrimaryColor }: Props< T > ) => {
	const popupState = usePopupState( {
		variant: 'popover',
		popupId: useId(),
	} );

	const handleMenuItemClick = ( index: number ) => {
		onClick( options[ index ] );
		popupState.close();
	};

	return (
		<>
			<StyledButton isPrimaryColor={ showPrimaryColor } size="small" { ...bindTrigger( popupState ) }>
				{ optionLabelOverrides[ value ] ?? value }
			</StyledButton>

			<Menu MenuListProps={ { dense: true } } { ...bindMenu( popupState ) }>
				{ options.map( ( option, index ) => (
					<MenuListItem
						key={ option }
						onClick={ () => handleMenuItemClick( index ) }
						primaryTypographyProps={ {
							variant: 'caption',
							sx: {
								...menuItemContentStyles,
								lineHeight: '1',
							},
						} }
						menuItemTextProps={ {
							sx: menuItemContentStyles,
						} }
					>
						{ optionLabelOverrides[ option ] ?? option.toUpperCase() }
					</MenuListItem>
				) ) }
			</Menu>
		</>
	);
};

const StyledButton = styled( Button, {
	shouldForwardProp: ( prop ) => prop !== 'isPrimaryColor',
} )( ( { isPrimaryColor, theme } ) => ( {
	color: isPrimaryColor ? theme.palette.text.primary : theme.palette.text.tertiary,
	font: 'inherit',
	minWidth: 'initial',
	textTransform: 'uppercase',
} ) );
