import Grid from 'elementor-app/ui/grid/grid';
import Button from '../button';
import SkipButton from '../skip-button';
import BackButton from '../back-button';

export default function FooterButtons( { actionButton, skipButton, className, backButton, pageId, backButtonDisabled } ) {
	let classNames = 'e-onboarding__footer';

	if ( className ) {
		classNames += ' ' + className;
	}

	if ( ! backButton ) {
		return (
			<Grid container alignItems="center" justify="space-between" className={ classNames }>
				{ actionButton && <Button buttonSettings={ actionButton } type="action" /> }
				{ skipButton && <SkipButton button={ skipButton } /> }
			</Grid>
		);
	}

	return (
		<Grid container alignItems="center" justify="space-between" className={ classNames }>
			<div className="e-onboarding__footer-start">
				<BackButton pageId={ pageId } disabled={ backButtonDisabled } />
				{ actionButton && <Button buttonSettings={ actionButton } type="action" /> }
			</div>
			{ skipButton && <SkipButton button={ skipButton } /> }
		</Grid>
	);
}

FooterButtons.propTypes = {
	actionButton: PropTypes.object,
	skipButton: PropTypes.object,
	className: PropTypes.string,
	backButton: PropTypes.bool,
	pageId: PropTypes.string,
	backButtonDisabled: PropTypes.bool,
};
