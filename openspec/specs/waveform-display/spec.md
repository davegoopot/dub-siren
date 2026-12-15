# waveform-display Specification

## Purpose
Presents the simulation visually so a novice can see cause and effect: live waveforms, timing readouts, an LED indicator, and an optional view inside the chip itself.

## Requirements

### Requirement: Live waveform display
The system SHALL render the capacitor voltage and the output square wave as continuously updating traces in a time window scaled to a few periods of the current frequency, with visual reference lines at 1/3 Vcc and 2/3 Vcc on the capacitor trace.

#### Scenario: Watching an oscillation
- **WHEN** the simulation is running
- **THEN** the capacitor trace visibly bounces between the 1/3 Vcc and 2/3 Vcc reference lines in sync with the output square wave

#### Scenario: Waveforms follow parameter changes
- **WHEN** the user changes R1, R2, C, or Vcc
- **THEN** the traces reflect the new timing within one frame and reference lines move if Vcc changed

### Requirement: LED output indicator
The system SHALL display an LED indicator that is lit while the output is high, blinking at the true simulated frequency so slow oscillations are visible.

#### Scenario: Slow blink
- **WHEN** components produce a frequency below roughly 10 Hz
- **THEN** the LED visibly blinks on and off with the output state

### Requirement: See-inside toggle
The system SHALL show the chip as a black box by default and provide a toggle that reveals the internal view: the two comparators tripping at the 1/3 and 2/3 Vcc thresholds, the SR flip-flop state, and the discharge transistor state, all animating in sync with the waveforms.

#### Scenario: Default black box
- **WHEN** the page loads
- **THEN** the chip is displayed as a black box with pins only, and internals are hidden

#### Scenario: Revealing internals
- **WHEN** the user enables the "See inside" toggle
- **THEN** the internal blocks are shown animating in sync with the capacitor trace

### Requirement: Novice-friendly pin presentation
The system SHALL present the 8 pins with both their standard names and plain-language labels so a novice can connect the schematic to datasheet pinouts.

#### Scenario: Reading a pin
- **WHEN** the internal or external view is shown
- **THEN** each pin displays its standard name (e.g., TRIG, THRES) alongside a plain-language description

### Requirement: Pin explanations
The system SHALL let the user select any pin on the chip diagram to show an explanation of what the pin is for, written as a paragraph in plain language, and SHALL mark the selected pin so it is clear which pin the explanation describes.

#### Scenario: Page load
- **WHEN** the page loads
- **THEN** no pin is selected and no explanation is shown

#### Scenario: Selecting a pin
- **WHEN** the user selects a pin on the chip diagram
- **THEN** an explanation of that pin is shown and the selected pin is marked in the diagram

#### Scenario: Changing or closing the explanation
- **WHEN** the user selects a different pin, or selects the same pin again
- **THEN** the explanation changes to the new pin, or is hidden

### Requirement: Example circuit
The system SHALL show the astable circuit being simulated: a wiring diagram in which R1, R2, C, the positive supply, ground and the LED are connected to the pins they connect to in the simulation, showing each component's current value, and a numbered list that describes each connection in plain language.

#### Scenario: Values follow the sliders
- **WHEN** the user changes R1, R2, C or Vcc
- **THEN** the values shown in the wiring diagram update to match

#### Scenario: Reading the wiring list
- **WHEN** the user reads the wiring list
- **THEN** each entry names the pin it refers to by number and standard name, and every pin is either connected by an entry or explicitly described as left unconnected

### Requirement: Current flow highlighting
The system SHALL highlight the path of current flow around the timing network in the example circuit at each phase of the oscillation: into the capacitor while it charges, and out of the capacitor while it discharges.

#### Scenario: Charging
- **WHEN** the output is high and the capacitor is charging
- **THEN** the diagram highlights the current path from the positive supply through R1 and R2 into the capacitor, with no current shown through pin 7

#### Scenario: Discharging
- **WHEN** the output is low and the capacitor is discharging
- **THEN** the diagram highlights the current path out of the capacitor through R2 and pin 7 to ground, with no current shown from the supply
