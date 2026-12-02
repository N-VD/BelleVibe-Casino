import cv2
cap = cv2.VideoCapture(1)  # même index que --camera
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1920)   # même résolution que detection.py
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 1080)
def clic(evt, x, y, *_):
    if evt == cv2.EVENT_LBUTTONDOWN:
        print(x, y, "HSV =", cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)[y, x])
cv2.namedWindow("hsv"); cv2.setMouseCallback("hsv", clic)
while cv2.waitKey(1) != ord("q"):
    ok, frame = cap.read()
    cv2.imshow("hsv", frame)