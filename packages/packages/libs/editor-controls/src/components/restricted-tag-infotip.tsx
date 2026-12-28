import * as React from 'react';
import { type PropsWithChildren } from 'react';
import { getContainer, getElementLabel, type PhrasingRestriction, selectElement } from '@elementor/editor-elements';
import { InfoCircleFilledIcon } from '@elementor/icons';
import { Alert, AlertAction, AlertTitle, Box, Infotip } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

type RestrictedTagInfotipProps = PropsWithChildren< {
	restriction: PhrasingRestriction;
} >;

function getContent( restriction: PhrasingRestriction ): string {
	if ( ! restriction.shouldRestrict ) {
		return '';
	}

	if ( 'ancestor' === restriction.reason ) {
		return __(
			'This element sits inside a heading, paragraph, inline or button container, so it stays inline. To pick another tag, change the tag of that container first.',
			'elementor'
		);
	}

	return sprintf(
		/* translators: %s is the element name, for example Tabs. */
		__(
			'Heading, paragraph, inline and button may hold only inline content. To pick one of them, first move the %s out of this container.',
			'elementor'
		),
		getElementLabel( restriction.elementId ) ?? __( 'element', 'elementor' )
	);
}

export const RestrictedTagInfotip: React.FC< RestrictedTagInfotipProps > = ( { restriction, children } ) => {
	if ( ! restriction.shouldRestrict ) {
		return <>{ children }</>;
	}

	const { elementId } = restriction;
	const showTakeMeThereCta = !! getContainer( elementId )?.view?.el;

	const content = (
		<Alert
			color="secondary"
			icon={ <InfoCircleFilledIcon /> }
			size="small"
			action={
				showTakeMeThereCta ? (
					<AlertAction
						sx={ { width: 'fit-content' } }
						variant="contained"
						color="secondary"
						onClick={ () => selectElement( elementId ) }
					>
						{ __( 'Take me there', 'elementor' ) }
					</AlertAction>
				) : undefined
			}
		>
			<AlertTitle>{ __( 'Inline content', 'elementor' ) }</AlertTitle>
			<Box component="span">{ getContent( restriction ) }</Box>
		</Alert>
	);

	return (
		<Infotip
			placement="right"
			content={ content }
			color="secondary"
			slotProps={ { popper: { sx: { width: 300 } } } }
		>
			<Box>{ children }</Box>
		</Infotip>
	);
};
