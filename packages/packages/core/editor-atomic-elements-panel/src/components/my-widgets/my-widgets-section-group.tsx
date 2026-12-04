import * as React from 'react';
import { useId, useState } from 'react';
import { ChevronDownIcon } from '@elementor/icons';
import { Box, ButtonBase, Collapse, Typography } from '@elementor/ui';

type Props = React.PropsWithChildren< {
	id: string;
	title: string;
} >;

export function MyWidgetsSectionGroup( { id, title, children }: Props ) {
	const [ isOpen, setIsOpen ] = useState( true );
	const contentId = useId();

	return (
		<Box>
			<ButtonBase
				aria-expanded={ isOpen }
				data-section-id={ id }
				aria-controls={ contentId }
				onClick={ () => setIsOpen( ( open ) => ! open ) }
				sx={ {
					width: '100%',
					justifyContent: 'space-between',
					py: 1,
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
				} }
			>
				<Typography variant="subtitle2" fontWeight={ 700 }>
					{ title }
				</Typography>
				<ChevronDownIcon
					fontSize="tiny"
					sx={ {
						transform: isOpen ? 'none' : 'rotate(-90deg)',
						'.rtl &': { transform: isOpen ? 'none' : 'rotate(90deg)' },
					} }
				/>
			</ButtonBase>
			<Collapse in={ isOpen } id={ contentId } unmountOnExit>
				<Box sx={ { pb: 2 } }>{ children }</Box>
			</Collapse>
		</Box>
	);
}
