import {
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	Stack,
	Typography,
} from '@elementor/ui';
import { AlertTriangleFilledIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

export function CodeEffectsWarningDialog( { open, canAuthor, onClose, onConfirm } ) {
	const message = canAuthor
		? __( 'This template includes interactions that run custom code. Only import it if you trust its source.', 'elementor' )
		: __( 'This template includes interactions that run custom code. You do not have permission to save custom code, so it will be left out of the import.', 'elementor' );

	return (
		<Dialog open={ open } onClose={ onClose } maxWidth="xs" fullWidth>
			<DialogContent sx={ { pt: 2, pb: 1.5 } }>
				<Stack spacing={ 1.5 }>
					<Stack direction="row" spacing={ 1.5 } alignItems="flex-start">
						<AlertTriangleFilledIcon sx={ { color: 'warning.dark', fontSize: 24, flexShrink: 0 } } />
						<Typography variant="subtitle1" sx={ { fontWeight: 500 } }>
							{ __( 'This template contains custom code', 'elementor' ) }
						</Typography>
					</Stack>
					<Typography variant="body2" color="text.secondary">
						{ message }
					</Typography>
				</Stack>
			</DialogContent>
			<DialogActions sx={ { px: 3, pb: 2 } }>
				<Button onClick={ onClose } color="secondary" variant="text">
					{ __( 'Cancel', 'elementor' ) }
				</Button>
				<Button onClick={ onConfirm } variant="contained">
					{ __( 'Continue', 'elementor' ) }
				</Button>
			</DialogActions>
		</Dialog>
	);
}

CodeEffectsWarningDialog.propTypes = {
	open: PropTypes.bool.isRequired,
	canAuthor: PropTypes.bool.isRequired,
	onClose: PropTypes.func.isRequired,
	onConfirm: PropTypes.func.isRequired,
};
