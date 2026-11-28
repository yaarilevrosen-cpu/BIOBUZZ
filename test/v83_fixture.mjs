// v83: רובוט דמיוני עם בלוק sim מלא (כמו גרסה 3 של 02, כולל null) — בלי שום נתון של הרובוט האמיתי.
import {fakeRobot} from './v82_fixture.mjs';
export function fakeRobotFull(over={}){
  const d=fakeRobot();
  d.version=5;
  d.sim={exit_mm:[-200,230,0],exit_deg:52,exit_dir_deg:0,balls:"pollen",
    shooter_motor_free_rpm:8000,shooter_motor_stall_nm:0.2,shooter_motors:3,shooter_ratio:"1:1",
    flywheel_mass_kg:0.5,flywheel_inertia_kgm2:0.0013,shot_rpm:null,slip:null,recovery_s:null,feed_s:null,volley_max:3,spinup_s:null,aim:"robot",
    intake_side:"front",intake_width_mm:300,intake_reach_mm:null,intake_axle_h_mm:75,intake_gap_mm:115,intake_time_s:null,intake_rpm:null,
    capacity:3,full_behavior:"block",from_floor:true,from_flower:"ramp",from_loading:true,
    intake_ratio:"1:1",transfer_ratio:"1:1",transfer_motor_options:[312,1150],
    drive_motor_free_rpm:223,drive_motor_stall_nm:2.4,drive_motor_stall_a:14,drive_motors:4,drive_ratio:"1:1",wheel_d_mm:128,
    max_speed_mps:null,software_speed_cap_mps:null,turn_rate_dps:null,strafe_eff:null,grip_mu:null,battery_v:13.5,
    camera_pos_mm:[40,180,30],camera_pitch_deg:40,camera_fov_v_deg:60,camera_px:800,
    ramp_stow_deg:100,ramp_deploy_deg:0,ramp_time_s:0.4,ramp_axis:{point_mm:[330,10,0],dir:[0,0,-1],parts:["flr"]},
    mass_kg:8.5};
  return Object.assign(d,over);
}
